import { Injectable, Logger } from '@nestjs/common';
import {
  AIMessage,
  HumanMessage,
  SystemMessage,
  type BaseMessage,
} from '@langchain/core/messages';
import { ChatOllama, type ChatOllamaInput } from '@langchain/ollama';
import type { ChatModelInput, ChatModelPort } from '../domain/chat.js';
import { ChatModelUnavailableError } from '../domain/chat.errors.js';

const NUMERIC_OPTIONS = [
  'numCtx',
  'numBatch',
  'numGpu',
  'mainGpu',
  'numThread',
  'numKeep',
  'seed',
  'topK',
  'topP',
  'tfsZ',
  'typicalP',
  'repeatLastN',
  'temperature',
  'repeatPenalty',
  'presencePenalty',
  'frequencyPenalty',
  'mirostat',
  'mirostatTau',
  'mirostatEta',
] as const;

const BOOLEAN_OPTIONS = [
  'numa',
  'lowVram',
  'f16Kv',
  'logitsAll',
  'vocabOnly',
  'useMmap',
  'useMlock',
  'embeddingOnly',
  'penalizeNewline',
] as const;

function chunkText(chunk: { content: unknown }) {
  if (typeof chunk.content === 'string') return chunk.content;

  if (Array.isArray(chunk.content)) {
    return chunk.content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (
          part &&
          typeof part === 'object' &&
          'type' in part &&
          part.type === 'text' &&
          'text' in part &&
          typeof part.text === 'string'
        ) {
          return part.text;
        }

        return '';
      })
      .join('');
  }

  return '';
}

function toMessages(input: ChatModelInput): BaseMessage[] {
  const history = input.messages.map((message) =>
    message.role === 'ASSISTANT'
      ? new AIMessage(message.content)
      : new HumanMessage(message.content),
  );

  return [new SystemMessage(input.instructions), ...history];
}

@Injectable()
export class LangChainOllamaChatModel implements ChatModelPort {
  private readonly logger = new Logger(LangChainOllamaChatModel.name);
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private modelCache: { expiresAt: number; models: string[] } | null = null;

  constructor() {
    this.baseUrl = (process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434')
      .trim()
      .replace(/\/+$/, '');
    this.timeoutMs = Number(process.env.OLLAMA_REQUEST_TIMEOUT_MS ?? 120_000);
  }

  async listModels(): Promise<string[]> {
    if (this.modelCache && this.modelCache.expiresAt > Date.now()) {
      return this.modelCache.models;
    }

    try {
      const response = await fetch(`${this.baseUrl}/api/tags`, {
        signal: AbortSignal.timeout(5_000),
      });

      if (!response.ok) {
        throw new Error(`Ollama respondeu ${response.status}.`);
      }

      const body = (await response.json()) as {
        models?: Array<{ name?: string }>;
      };
      const models = (body.models ?? [])
        .map((model) => model.name)
        .filter((name): name is string => Boolean(name));

      this.modelCache = { expiresAt: Date.now() + 30_000, models };
      return models;
    } catch (error) {
      this.logger.warn(
        `Não foi possível listar modelos do Ollama em ${this.baseUrl}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      throw new ChatModelUnavailableError();
    }
  }

  async *stream(input: ChatModelInput): AsyncIterable<string> {
    const options = this.buildOptions(input);
    const model = new ChatOllama(options);
    const signal = AbortSignal.any([
      input.signal,
      AbortSignal.timeout(this.timeoutMs),
    ]);

    const result = await model.stream(toMessages(input), { signal });

    for await (const chunk of result) {
      const text = chunkText(chunk);
      if (text) yield text;
    }
  }

  private buildOptions(input: ChatModelInput): ChatOllamaInput {
    const options: Record<string, unknown> = {
      model: input.model,
      baseUrl: this.baseUrl,
      checkOrPullModel: false,
    };

    if (input.temperature !== null) options.temperature = input.temperature;
    if (input.maxTokens !== null) options.numPredict = input.maxTokens;

    const settings = input.settings ?? {};

    for (const key of NUMERIC_OPTIONS) {
      const value = settings[key];
      if (typeof value === 'number' && Number.isFinite(value)) {
        options[key] = value;
      }
    }

    for (const key of BOOLEAN_OPTIONS) {
      const value = settings[key];
      if (typeof value === 'boolean') {
        options[key] = value;
      }
    }

    if (
      Array.isArray(settings.stop) &&
      settings.stop.every((value) => typeof value === 'string')
    ) {
      options.stop = settings.stop;
    }

    if (
      typeof settings.keepAlive === 'string' ||
      typeof settings.keepAlive === 'number'
    ) {
      options.keepAlive = settings.keepAlive;
    }

    return options as ChatOllamaInput;
  }
}
