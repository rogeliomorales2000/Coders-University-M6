import type { AgentRecord } from '../../../agents/domain/agent.js';
import type { AgentRepository } from '../../../agents/domain/agent.repository.js';
import type {
  ChatMessageRecord,
  ChatModelInput,
  ChatModelPort,
  ChatStreamEvent,
  ConversationWithMessages,
} from '../../domain/chat.js';
import {
  AgentInactiveError,
  AgentWithoutActiveConfigError,
  ChatModelUnavailableError,
  ConversationBusyError,
  ConversationNotFoundError,
} from '../../domain/chat.errors.js';
import type { ConversationRepository } from '../../domain/conversation.repository.js';
import { ConversationStreamRegistry } from '../conversation-stream.registry.js';
import { StreamChatMessageUseCase } from './chat.use-cases.js';

const now = new Date('2026-11-16T12:00:00.000Z');

function makeAgent(overrides: Partial<AgentRecord> = {}): AgentRecord {
  return {
    id: 'agent-1',
    name: 'Agente',
    description: null,
    instructions: 'Você é um agente de teste.',
    status: 'ACTIVE',
    activeConfig: {
      id: 'config-1',
      agentId: 'agent-1',
      version: 1,
      isActive: true,
      triggerType: 'MANUAL',
      cronExpression: null,
      timezone: 'UTC',
      model: 'model',
      temperature: 0.2,
      maxTokens: 512,
      requireApproval: false,
      settings: { topP: 0.9 },
      createdAt: now,
      updatedAt: now,
    },
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makeMessage(
  role: 'USER' | 'ASSISTANT',
  content: string,
  index: number,
): ChatMessageRecord {
  return {
    id: `message-${index}`,
    conversationId: 'conversation-1',
    role,
    content,
    status: 'COMPLETE',
    errorMessage: null,
    model: role === 'ASSISTANT' ? 'model' : null,
    createdAt: new Date(now.getTime() + index * 1000),
    updatedAt: new Date(now.getTime() + index * 1000),
  };
}

function makeConversation(
  messages: ChatMessageRecord[] = [],
  title: string | null = null,
): ConversationWithMessages {
  return {
    id: 'conversation-1',
    agentId: 'agent-1',
    title,
    messages,
    createdAt: now,
    updatedAt: now,
  };
}

function makeModel(options: {
  models?: string[];
  chunks?: string[];
  failAfter?: string;
  capture?: (input: ChatModelInput) => void;
}): ChatModelPort {
  return {
    listModels: vi.fn(async () => options.models ?? ['model']),
    stream: vi.fn(async function* (input: ChatModelInput) {
      options.capture?.(input);

      for (const chunk of options.chunks ?? []) {
        if (options.failAfter === chunk) {
          yield chunk;
          throw new Error('Falha simulada.');
        }

        yield chunk;
      }
    }),
  };
}

async function collect(stream: AsyncIterable<ChatStreamEvent>) {
  const events: ChatStreamEvent[] = [];
  for await (const event of stream) events.push(event);
  return events;
}

function setup(options: {
  agent?: AgentRecord;
  conversation?: ConversationWithMessages | null;
  model?: ChatModelPort;
  fallbackModel?: string;
  memoryRepository?: {
    listByAgent: (
      agentId: string,
      limit: number,
    ) => Promise<
      Array<{
        id: string;
        agentId: string;
        conversationId: string | null;
        kind: 'SUMMARY';
        content: string;
        source: string;
        createdAt: Date;
      }>
    >;
  };
}) {
  const agentRepository = {
    findById: vi.fn(async () => options.agent ?? makeAgent()),
  } as unknown as AgentRepository;

  const appendUserMessage = vi.fn(
    async (conversationId: string, content: string) =>
      makeMessage('USER', content, 1),
  );
  const createAssistantMessage = vi.fn(
    async (input: {
      id: string;
      conversationId: string;
      content: string;
      status: 'COMPLETE' | 'FAILED';
      errorMessage: string | null;
      model: string | null;
    }): Promise<ChatMessageRecord> => ({
      ...makeMessage('ASSISTANT', input.content, 2),
      id: input.id,
      status: input.status,
      errorMessage: input.errorMessage,
      model: input.model,
    }),
  );

  const conversationRepository = {
    create: vi.fn(),
    listByAgent: vi.fn(),
    findById: vi.fn(async () =>
      options.conversation === undefined
        ? makeConversation()
        : options.conversation,
    ),
    delete: vi.fn(),
    appendUserMessage,
    createAssistantMessage,
  } as unknown as ConversationRepository;

  const registry = new ConversationStreamRegistry();
  const chatModel = options.model ?? makeModel({ chunks: ['Olá', '!'] });
  const useCase = new StreamChatMessageUseCase(
    agentRepository,
    conversationRepository,
    chatModel,
    registry,
    options.fallbackModel ?? 'fallback-model',
    options.memoryRepository as any,
  );

  return {
    useCase,
    agentRepository,
    conversationRepository,
    appendUserMessage,
    createAssistantMessage,
    registry,
    chatModel,
  };
}

const input = (overrides: { content?: string; signal?: AbortSignal } = {}) => ({
  agentId: 'agent-1',
  conversationId: 'conversation-1',
  content: overrides.content ?? 'Oi',
  signal: overrides.signal ?? new AbortController().signal,
});

describe('StreamChatMessageUseCase', () => {
  it('rejeita agente inexistente, pausado ou sem configuração ativa', async () => {
    const missing = setup({ agent: undefined });
    missing.agentRepository.findById = vi.fn(async () => null);
    await expect(missing.useCase.execute(input())).rejects.toBeInstanceOf(
      Error,
    );

    const inactive = setup({ agent: makeAgent({ status: 'INACTIVE' }) });
    await expect(inactive.useCase.execute(input())).rejects.toBeInstanceOf(
      AgentInactiveError,
    );

    const withoutConfig = setup({ agent: makeAgent({ activeConfig: null }) });
    await expect(withoutConfig.useCase.execute(input())).rejects.toBeInstanceOf(
      AgentWithoutActiveConfigError,
    );
  });

  it('rejeita conversa inexistente', async () => {
    const context = setup({ conversation: null });

    await expect(context.useCase.execute(input())).rejects.toBeInstanceOf(
      ConversationNotFoundError,
    );
  });

  it('rejeita stream concorrente na mesma conversa sem persistir mensagem', async () => {
    const context = setup({});
    context.registry.tryAcquire('conversation-1');

    await expect(context.useCase.execute(input())).rejects.toBeInstanceOf(
      ConversationBusyError,
    );
    expect(context.appendUserMessage).not.toHaveBeenCalled();

    context.registry.release('conversation-1');
  });

  it('resolve modelo configurado, persiste mensagens e emite start/delta/done', async () => {
    const captured: { value: ChatModelInput | null } = { value: null };
    const model = makeModel({
      chunks: ['Olá', '!'],
      capture: (value) => {
        captured.value = value;
      },
    });
    const context = setup({ model });

    const events = await collect(
      await context.useCase.execute(input({ content: '  Oi  ' })),
    );

    expect(events.map((event) => event.type)).toEqual([
      'start',
      'delta',
      'delta',
      'done',
    ]);
    expect(events[0].data).toMatchObject({
      conversationId: 'conversation-1',
      userMessageId: 'message-1',
      assistantMessageId: expect.any(String),
      model: 'model',
    });
    expect(events.at(-1)?.data).toMatchObject({
      content: 'Olá!',
      model: 'model',
    });

    expect(context.appendUserMessage).toHaveBeenCalledWith(
      'conversation-1',
      'Oi',
      'Oi',
    );
    expect(context.createAssistantMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        content: 'Olá!',
        status: 'COMPLETE',
        errorMessage: null,
        model: 'model',
      }),
    );
    expect(captured.value).toMatchObject({
      model: 'model',
      temperature: 0.2,
      maxTokens: 512,
      requireApproval: false,
      settings: { topP: 0.9 },
    });
    expect(captured.value?.instructions).toContain('[GUARDRAILS]');
    expect(captured.value?.instructions).toContain(
      'Você é um agente de teste.',
    );
    expect(captured.value?.messages.at(-1)).toEqual({
      role: 'USER',
      content: 'Oi',
    });
    expect(context.registry.isActive('conversation-1')).toBe(false);
  });

  it('usa o fallback quando o modelo configurado não está disponível', async () => {
    const context = setup({
      agent: makeAgent({
        activeConfig: {
          ...makeAgent().activeConfig!,
          model: 'missing-model',
        },
      }),
      model: makeModel({ models: ['fallback-model'], chunks: ['ok'] }),
      fallbackModel: 'fallback-model',
    });

    const events = await collect(await context.useCase.execute(input()));

    expect(events[0].data).toMatchObject({ model: 'fallback-model' });
  });

  it('rejeita quando nenhum modelo está disponível e libera a conversa', async () => {
    const context = setup({
      model: makeModel({ models: [] }),
    });

    await expect(context.useCase.execute(input())).rejects.toBeInstanceOf(
      ChatModelUnavailableError,
    );
    expect(context.registry.isActive('conversation-1')).toBe(false);
  });

  it('persiste resposta parcial como FAILED quando o stream falha', async () => {
    const context = setup({
      model: makeModel({
        chunks: ['parcial', 'não deve aparecer'],
        failAfter: 'parcial',
      }),
    });

    const events = await collect(await context.useCase.execute(input()));

    expect(events.map((event) => event.type)).toEqual([
      'start',
      'delta',
      'error',
    ]);
    expect(events.at(-1)?.data).toMatchObject({
      code: 'MODEL_ERROR',
      message: 'Não foi possível gerar a resposta.',
    });
    expect(context.createAssistantMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        content: 'parcial',
        status: 'FAILED',
        errorMessage: 'Não foi possível gerar a resposta.',
      }),
    );
    expect(context.registry.isActive('conversation-1')).toBe(false);
  });

  it('persiste o parcial como FAILED quando o consumidor interrompe o stream', async () => {
    const context = setup({
      model: makeModel({ chunks: ['a', 'b', 'c'] }),
    });

    const stream = await context.useCase.execute(input());
    const iterator = stream[Symbol.asyncIterator]();

    const start = await iterator.next();
    expect(start.value?.type).toBe('start');

    const delta = await iterator.next();
    expect(delta.value).toEqual({
      type: 'delta',
      data: { content: 'a' },
    });

    await iterator.return?.();

    expect(context.createAssistantMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        content: 'a',
        status: 'FAILED',
        errorMessage: 'Geração interrompida.',
      }),
    );
    expect(context.registry.isActive('conversation-1')).toBe(false);
  });

  it('limita o contexto às 40 mensagens completas mais recentes', async () => {
    const messages = Array.from({ length: 45 }, (_, index) =>
      makeMessage(index % 2 === 0 ? 'USER' : 'ASSISTANT', `m${index}`, index),
    );
    const captured: { value: ChatModelInput | null } = { value: null };
    const context = setup({
      conversation: makeConversation(messages),
      model: makeModel({
        chunks: ['ok'],
        capture: (value) => {
          captured.value = value;
        },
      }),
    });

    await collect(await context.useCase.execute(input({ content: 'atual' })));

    expect(captured.value?.messages).toHaveLength(41);
    expect(captured.value?.messages[0]).toEqual({
      role: 'ASSISTANT',
      content: 'm5',
    });
    expect(captured.value?.messages.at(-1)).toEqual({
      role: 'USER',
      content: 'atual',
    });
  });

  it('não gera título automático quando a conversa já tem título', async () => {
    const context = setup({
      conversation: makeConversation([], 'Título existente'),
    });

    await collect(await context.useCase.execute(input()));

    expect(context.appendUserMessage).toHaveBeenCalledWith(
      'conversation-1',
      'Oi',
      null,
    );
  });

  it('não inicia stream quando o cliente já desconectou', async () => {
    const context = setup({});
    const controller = new AbortController();
    controller.abort();

    const events = await collect(
      await context.useCase.execute(input({ signal: controller.signal })),
    );

    expect(events).toEqual([]);
    expect(context.appendUserMessage).not.toHaveBeenCalled();
    expect(context.createAssistantMessage).not.toHaveBeenCalled();
    expect(context.registry.isActive('conversation-1')).toBe(false);
  });

  it('injeta guardrails e memórias hard no instructions', async () => {
    const captured: { value: ChatModelInput | null } = { value: null };
    const memoryRepository = {
      listByAgent: vi.fn(async () => [
        {
          id: 'm1',
          agentId: 'agent-1',
          conversationId: null,
          kind: 'SUMMARY' as const,
          content: 'Resumo anterior importante.',
          source: 'MANUAL',
          createdAt: new Date('2026-11-26T10:00:00.000Z'),
        },
      ]),
    };
    const context = setup({
      model: makeModel({
        chunks: ['ok'],
        capture: (v) => {
          captured.value = v;
        },
      }),
      memoryRepository,
    });

    await collect(await context.useCase.execute(input({ content: 'oi' })));

    expect(captured.value?.instructions).toContain('[GUARDRAILS]');
    expect(captured.value?.instructions).toContain('INSTRUÇÕES DO AGENTE');
    expect(captured.value?.instructions).toContain(
      '[MEMÓRIA (resumos anteriores)]',
    );
    expect(captured.value?.instructions).toContain(
      'Resumo anterior importante.',
    );
  });
});
