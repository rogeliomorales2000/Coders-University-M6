import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ChatOllama } from '@langchain/ollama';
import {
  AIMessage,
  HumanMessage,
  SystemMessage,
} from '@langchain/core/messages';
import { PrismaService } from '../prisma/prisma.service.js';
import { evaluateSqlPolicy } from './domain/sql-policy.js';
import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import os from 'node:os';

interface StreamEvent {
  type: 'start' | 'delta' | 'done' | 'error';
  data: Record<string, unknown>;
}

const PERSONAL_AGENT_NAME = 'personal-ai';
const DEFAULT_OLLAMA = process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434';
const DEFAULT_MODEL = process.env.OLLAMA_MODEL ?? 'llama3.2';
const MAX_AUDIO_BYTES = Number(
  process.env.PERSONAL_AI_MAX_AUDIO_BYTES ?? 10 * 1024 * 1024,
);
const ALLOWED_AUDIO = new Set([
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/wav',
  'audio/x-wav',
  'audio/webm;codecs=opus',
  'video/webm',
]);

function normalizeMime(mime: string | undefined | null) {
  return (mime ?? '').split(';')[0].trim().toLowerCase();
}

@Injectable()
export class PersonalAiService {
  private readonly logger = new Logger(PersonalAiService.name);

  constructor(private readonly prisma: PrismaService) {}

  private async ensureAgent() {
    const existing = await this.prisma.agent.findFirst({
      where: { name: PERSONAL_AGENT_NAME },
    });
    if (existing) return existing;
    return this.prisma.agent.create({
      data: {
        name: PERSONAL_AGENT_NAME,
        description: 'Agente pessoal fixo do sistema',
        instructions:
          'Você é um assistente pessoal privado. Seja útil, claro e seguro. Use memória do usuário quando relevante. Para SQL, respeite políticas e confirmação.',
        status: 'ACTIVE',
      },
    });
  }

  async listConversations(userId: string) {
    const agent = await this.ensureAgent();
    return this.prisma.conversation.findMany({
      where: { agentId: agent.id, userId },
      orderBy: { updatedAt: 'desc' },
      include: { messages: { orderBy: { createdAt: 'desc' }, take: 1 } },
    });
  }

  async createConversation(userId: string, title?: string | null) {
    const agent = await this.ensureAgent();
    return this.prisma.conversation.create({
      data: { agentId: agent.id, userId, title: title?.trim() || null },
    });
  }

  async getConversation(userId: string, id: string) {
    const agent = await this.ensureAgent();
    const conv = await this.prisma.conversation.findFirst({
      where: { id, agentId: agent.id, userId },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
    if (!conv) throw new NotFoundException('Conversa não encontrada.');
    return conv;
  }

  private async getOwnedConversation(userId: string, id: string) {
    const agent = await this.ensureAgent();
    const conv = await this.prisma.conversation.findFirst({
      where: { id, agentId: agent.id, userId },
    });
    if (!conv) throw new NotFoundException('Conversa não encontrada.');
    return conv;
  }

  private async loadContext(userId: string, agentId: string) {
    const memories = await this.prisma.agentMemory.findMany({
      where: { agentId, userId },
      orderBy: { createdAt: 'desc' },
      take: 5,
    });
    return memories
      .map((m) => `- ${m.content}`)
      .join('\n')
      .slice(0, 2000);
  }

  private buildSystemPrompt(memoryBlock: string) {
    return [
      'Você é o Personal AI, assistente pessoal privado do usuário autenticado.',
      'Responda em pt-BR, com clareza e objetividade.',
      'Só use dados do próprio usuário/contexto. Não exponha segredos (senhas, hashes, chaves, tokens).',
      'Quando o usuário pedir SQL: você pode executar SQL no banco da app, incluindo DDL, mas operações DDL/destrutivas exigem confirmação explícita prévia.',
      'Se uma operação exigir confirmação, explique o SQL e peça confirmação clara.',
      memoryBlock ? `Memórias do usuário (uso interno):\n${memoryBlock}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  async *streamTextMessage(
    userId: string,
    conversationId: string,
    content: string,
    signal: AbortSignal,
  ): AsyncIterable<StreamEvent> {
    const conversation = await this.getOwnedConversation(
      userId,
      conversationId,
    );
    const trimmed = content.trim();
    if (!trimmed) throw new BadRequestException('Mensagem vazia.');

    const userMsg = await this.prisma.chatMessage.create({
      data: {
        conversationId: conversation.id,
        role: 'USER',
        content: trimmed,
        status: 'COMPLETE',
      },
    });

    const history = await this.prisma.chatMessage.findMany({
      where: { conversationId: conversation.id },
      orderBy: { createdAt: 'asc' },
      take: 20,
    });
    const memoryBlock = await this.loadContext(userId, conversation.agentId);
    const model = process.env.PERSONAL_AI_MODEL ?? DEFAULT_MODEL;
    const assistantId = randomUUID();

    yield {
      type: 'start',
      data: {
        conversationId: conversation.id,
        userMessageId: userMsg.id,
        assistantMessageId: assistantId,
        model,
      },
    };

    let full = '';
    try {
      const llm = new ChatOllama({
        baseUrl: DEFAULT_OLLAMA,
        model,
        temperature: 0.2,
      });
      const messages = [
        new SystemMessage(this.buildSystemPrompt(memoryBlock)),
        ...history
          .filter((m) => m.id !== userMsg.id || true)
          .map((m) =>
            m.role === 'ASSISTANT'
              ? new AIMessage(m.content)
              : new HumanMessage(m.content),
          ),
      ];
      // ensure current message present (it is, but safe)
      const stream = await llm.stream(messages, { signal } as any);
      for await (const chunk of stream) {
        const delta =
          typeof chunk.content === 'string'
            ? chunk.content
            : Array.isArray(chunk.content)
              ? chunk.content.map((p: any) => p?.text ?? '').join('')
              : '';
        if (!delta) continue;
        full += delta;
        yield { type: 'delta', data: { content: delta } };
      }

      const saved = await this.prisma.chatMessage.create({
        data: {
          id: assistantId,
          conversationId: conversation.id,
          role: 'ASSISTANT',
          content: full || '(sem resposta)',
          status: 'COMPLETE',
          model,
        },
      });
      await this.prisma.conversation.update({
        where: { id: conversation.id },
        data: { updatedAt: new Date() },
      });
      await this.saveMemoryBestEffort(
        userId,
        conversation.agentId,
        conversation.id,
        trimmed,
        full,
      );
      yield {
        type: 'done',
        data: {
          assistantMessageId: saved.id,
          content: saved.content,
          model,
          createdAt: saved.createdAt.toISOString(),
        },
      };
    } catch (err: any) {
      if (signal.aborted) {
        await this.prisma.chatMessage
          .create({
            data: {
              id: assistantId,
              conversationId: conversation.id,
              role: 'ASSISTANT',
              content: full,
              status: 'FAILED',
              errorMessage: 'Geração interrompida.',
              model,
            },
          })
          .catch(() => undefined);
        yield {
          type: 'error',
          data: { code: 'aborted', message: 'Geração interrompida.' },
        };
        return;
      }
      const message = err?.message
        ? String(err.message)
        : 'Falha ao gerar resposta.';
      await this.prisma.chatMessage
        .create({
          data: {
            id: assistantId,
            conversationId: conversation.id,
            role: 'ASSISTANT',
            content: full,
            status: 'FAILED',
            errorMessage: message,
            model,
          },
        })
        .catch(() => undefined);
      yield { type: 'error', data: { code: 'chat_error', message } };
    }
  }

  private async saveMemoryBestEffort(
    userId: string,
    agentId: string,
    conversationId: string,
    userText: string,
    assistantText: string,
  ) {
    const content =
      `Usuário pediu: ${userText.slice(0, 300)} | Assistente respondeu: ${assistantText.slice(0, 500)}`.trim();
    if (content.length < 20) return;
    try {
      await this.prisma.agentMemory.create({
        data: {
          agentId,
          userId,
          conversationId,
          kind: 'SUMMARY',
          content,
          source: 'auto-turn',
        },
      });
    } catch (e) {
      this.logger.warn('Falha ao salvar memória: ' + (e as Error).message);
    }
  }

  async transcribeAudio(
    userId: string,
    file: {
      buffer: Buffer;
      mimetype: string;
      originalname: string;
      size: number;
    },
  ) {
    this.validateAudio(file);
    const text = await this.runStt(file);
    await this.prisma.personalAudioAsset
      .create({
        data: {
          userId,
          direction: 'INPUT',
          mimeType: normalizeMime(file.mimetype) || 'audio/webm',
          sizeBytes: file.size,
          transcript: text,
        },
      })
      .catch(() => undefined);
    return {
      text,
      mimeType: normalizeMime(file.mimetype),
      sizeBytes: file.size,
    };
  }

  private validateAudio(file: {
    buffer: Buffer;
    mimetype: string;
    size: number;
  }) {
    if (!file?.buffer?.length)
      throw new BadRequestException('Arquivo de áudio obrigatório.');
    if (file.size > MAX_AUDIO_BYTES)
      throw new BadRequestException(
        `Áudio excede o limite de ${MAX_AUDIO_BYTES} bytes.`,
      );
    const mime = normalizeMime(file.mimetype);
    if (
      mime &&
      !ALLOWED_AUDIO.has(mime) &&
      !mime.startsWith('audio/') &&
      mime !== 'video/webm'
    ) {
      throw new BadRequestException('Formato de áudio não suportado.');
    }
  }

  private async runStt(file: {
    buffer: Buffer;
    mimetype: string;
    originalname: string;
  }): Promise<string> {
    const endpoint = process.env.PERSONAL_AI_STT_URL ?? 'http://127.0.0.1:9000/v1/audio/transcriptions';
    if (endpoint) {
      const form = new FormData();
      const bytes = Uint8Array.from(file.buffer);
      const blob = new Blob([bytes], { type: file.mimetype || 'audio/webm' });
      form.append('file', blob, file.originalname || 'audio.webm');
      form.append('model', process.env.PERSONAL_AI_STT_MODEL ?? 'whisper-1');
      let res: Response;
      try {
        res = await fetch(endpoint, { method: 'POST', body: form });
      } catch (e: any) {
        throw new BadRequestException('STT local indisponível em ' + endpoint + '. Suba um servidor STT local ou configure PERSONAL_AI_STT_CMD. (' + String((e as any)?.message ?? e) + ')');
      }
      if (!res.ok)
        throw new BadRequestException(`Falha no STT local (${res.status}).`);
      const data: any = await res.json().catch(() => ({}));
      const text = data?.text ?? data?.transcript ?? data?.result;
      if (typeof text !== 'string' || !text.trim())
        throw new BadRequestException('STT não retornou transcrição.');
      return text.trim();
    }

    // Fallback local command (whisper.cpp/whisper-cli style) if configured
    const cmd = process.env.PERSONAL_AI_STT_CMD;
    if (cmd) {
      const tmp = path.join(os.tmpdir(), `personal-ai-${randomUUID()}.webm`);
      await fs.writeFile(tmp, file.buffer);
      try {
        const { execFile } = await import('node:child_process');
        const { promisify } = await import('node:util');
        const execFileAsync = promisify(execFile);
        const args = (process.env.PERSONAL_AI_STT_ARGS ?? '')
          .split(' ')
          .filter(Boolean)
          .map((a) => (a === '{file}' ? tmp : a));
        const { stdout } = await execFileAsync(cmd, args, { timeout: 120000 });
        const text = String(stdout).trim();
        if (!text)
          throw new BadRequestException('STT local não retornou texto.');
        return text;
      } finally {
        await fs.unlink(tmp).catch(() => undefined);
      }
    }

    throw new BadRequestException(
      'STT local não configurado. Defina PERSONAL_AI_STT_URL ou PERSONAL_AI_STT_CMD.',
    );
  }

  private async runTts(
    text: string,
  ): Promise<{ buffer: Buffer; mimeType: string }> {
    const endpoint = process.env.PERSONAL_AI_TTS_URL ?? 'http://127.0.0.1:9001/v1/audio/speech';
    if (endpoint) {
      let res: Response;
      try {
        const voice = process.env.PERSONAL_AI_TTS_VOICE ?? 'pt_BR';
        const format = process.env.PERSONAL_AI_TTS_FORMAT ?? 'wav';
        res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            // compat: nosso contrato simples
            text,
            voice,
            format,
            // compat: OpenAI-like (/v1/audio/speech)
            input: text,
            model: process.env.PERSONAL_AI_TTS_MODEL ?? process.env.PERSONAL_AI_MODEL ?? 'tts-1',
            response_format: format,
          }),
        });
      } catch (e: any) {
        throw new BadRequestException(
          `TTS local indisponível em ${endpoint}. Suba um servidor TTS local ou configure PERSONAL_AI_TTS_CMD. (${String(e?.message ?? e)})`,
        );
      }
      if (!res.ok)
        throw new BadRequestException(`Falha no TTS local (${res.status}).`);
      const arrayBuffer = await res.arrayBuffer();
      const mimeType = res.headers.get('content-type') || 'audio/wav';
      return { buffer: Buffer.from(arrayBuffer), mimeType };
    }

    const cmd = process.env.PERSONAL_AI_TTS_CMD;
    if (cmd) {
      const out = path.join(os.tmpdir(), `personal-ai-tts-${randomUUID()}.wav`);
      try {
        const { execFile } = await import('node:child_process');
        const { promisify } = await import('node:util');
        const execFileAsync = promisify(execFile);
        const args = (process.env.PERSONAL_AI_TTS_ARGS ?? '')
          .split(' ')
          .filter(Boolean)
          .map((a) => (a === '{text}' ? text : a === '{out}' ? out : a));
        await execFileAsync(cmd, args, { timeout: 120000 });
        const buffer = await fs.readFile(out);
        return { buffer, mimeType: 'audio/wav' };
      } finally {
        await fs.unlink(out).catch(() => undefined);
      }
    }

    throw new BadRequestException(
      'TTS local não configurado. Defina PERSONAL_AI_TTS_URL ou PERSONAL_AI_TTS_CMD.',
    );
  }

  async executeSql(
    userId: string,
    conversationId: string | null,
    sql: string,
    confirmed = false,
  ) {
    const policy = evaluateSqlPolicy(sql);
    const base = {
      userId,
      conversationId,
      sqlText: policy.normalized,
      operationType: policy.operationType as any,
      riskLevel: policy.riskLevel,
      requiresConfirmation: policy.requiresConfirmation,
    };

    if (!policy.allowed) {
      await this.prisma.personalSqlAuditLog.create({
        data: {
          ...base,
          status: 'BLOCKED',
          errorMessage: policy.reason ?? 'Bloqueado por política.',
        },
      });
      throw new ForbiddenException(
        policy.reason ?? 'SQL bloqueado por política.',
      );
    }

    if (policy.requiresConfirmation && !confirmed) {
      const pending = await this.prisma.personalSqlAuditLog.create({
        data: { ...base, status: 'PENDING_CONFIRMATION' },
      });
      return {
        status: 'PENDING_CONFIRMATION',
        confirmationId: pending.id,
        operationType: policy.operationType,
        riskLevel: policy.riskLevel,
        sql: policy.normalized,
        message:
          'Confirmação explícita necessária antes de executar SQL destrutivo/DDL.',
      };
    }

    const started = Date.now();
    try {
      const result: any = await this.prisma.$queryRawUnsafe(policy.normalized);
      const durationMs = Date.now() - started;
      const rows = Array.isArray(result) ? result : [result];
      const safeRows = rows.slice(0, 100);
      await this.prisma.personalSqlAuditLog.create({
        data: {
          ...base,
          status: 'EXECUTED',
          confirmedAt: confirmed ? new Date() : null,
          durationMs,
          resultSummary: `rows=${rows.length}`,
        },
      });
      return {
        status: 'EXECUTED',
        operationType: policy.operationType,
        rowCount: rows.length,
        rows: safeRows,
        durationMs,
      };
    } catch (e: any) {
      const durationMs = Date.now() - started;
      await this.prisma.personalSqlAuditLog.create({
        data: {
          ...base,
          status: 'FAILED',
          confirmedAt: confirmed ? new Date() : null,
          durationMs,
          errorMessage: String(e?.message ?? e),
        },
      });
      throw new BadRequestException('Falha ao executar SQL.');
    }
  }

  async confirmSql(userId: string, confirmationId: string, approve: boolean) {
    const pending = await this.prisma.personalSqlAuditLog.findFirst({
      where: { id: confirmationId, userId },
    });
    if (!pending) throw new NotFoundException('Confirmação não encontrada.');
    if (pending.status !== 'PENDING_CONFIRMATION')
      throw new BadRequestException('Confirmação não está pendente.');
    if (!approve) {
      await this.prisma.personalSqlAuditLog.update({
        where: { id: pending.id },
        data: { status: 'CANCELED' },
      });
      return { status: 'CANCELED' };
    }
    // execute and mark as new executed log linked by same SQL; simple MVP
    return this.executeSql(
      userId,
      pending.conversationId,
      pending.sqlText,
      true,
    );
  }

  async webFetch(url: string) {
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      throw new BadRequestException('URL inválida.');
    }
    if (!['http:', 'https:'].includes(parsed.protocol))
      throw new BadRequestException('Apenas http/https.');
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('172.')
    ) {
      throw new ForbiddenException('URL local/privada bloqueada.');
    }
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch(parsed.toString(), {
        signal: controller.signal,
        redirect: 'error',
      });
      const text = await res.text();
      return {
        url: parsed.toString(),
        status: res.status,
        contentType: res.headers.get('content-type'),
        body: text.slice(0, 20000),
      };
    } finally {
      clearTimeout(t);
    }
  }

  async handleAudioMessage(
    userId: string,
    conversationId: string,
    file: {
      buffer: Buffer;
      mimetype: string;
      originalname: string;
      size: number;
    },
  ) {
    const transcription = await this.transcribeAudio(userId, file);
    // generate assistant response (non-streaming internal) then TTS
    const conversation = await this.getOwnedConversation(
      userId,
      conversationId,
    );
    const userMsg = await this.prisma.chatMessage.create({
      data: {
        conversationId: conversation.id,
        role: 'USER',
        content: transcription.text,
        status: 'COMPLETE',
      },
    });
    const history = await this.prisma.chatMessage.findMany({
      where: { conversationId: conversation.id },
      orderBy: { createdAt: 'asc' },
      take: 20,
    });
    const memoryBlock = await this.loadContext(userId, conversation.agentId);
    const model = process.env.PERSONAL_AI_MODEL ?? DEFAULT_MODEL;
    const llm = new ChatOllama({
      baseUrl: DEFAULT_OLLAMA,
      model,
      temperature: 0.2,
    });
    const messages = [
      new SystemMessage(this.buildSystemPrompt(memoryBlock)),
      ...history.map((m) =>
        m.role === 'ASSISTANT'
          ? new AIMessage(m.content)
          : new HumanMessage(m.content),
      ),
    ];
    const ai = await llm.invoke(messages);
    const assistantText =
      typeof ai.content === 'string'
        ? ai.content
        : Array.isArray(ai.content)
          ? ai.content.map((p: any) => p?.text ?? '').join('')
          : String(ai.content ?? '');
    const assistantMsg = await this.prisma.chatMessage.create({
      data: {
        conversationId: conversation.id,
        role: 'ASSISTANT',
        content: assistantText || '(sem resposta)',
        status: 'COMPLETE',
        model,
      },
    });
    await this.prisma.conversation.update({
      where: { id: conversation.id },
      data: { updatedAt: new Date() },
    });
    await this.saveMemoryBestEffort(
      userId,
      conversation.agentId,
      conversation.id,
      transcription.text,
      assistantText,
    );
    const tts = await this.runTts(assistantText || 'Sem resposta.');
    await this.prisma.personalAudioAsset
      .create({
        data: {
          userId,
          conversationId: conversation.id,
          direction: 'OUTPUT',
          mimeType: tts.mimeType,
          sizeBytes: tts.buffer.length,
          transcript: assistantText,
        },
      })
      .catch(() => undefined);
    return {
      conversationId: conversation.id,
      userMessageId: userMsg.id,
      assistantMessageId: assistantMsg.id,
      transcription,
      assistantText,
      audio: { mimeType: tts.mimeType, base64: tts.buffer.toString('base64') },
    };
  }
}




