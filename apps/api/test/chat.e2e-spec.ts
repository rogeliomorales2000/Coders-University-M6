import 'dotenv/config';
import type { INestApplication } from '@nestjs/common';
import { WsAdapter } from '@nestjs/platform-ws';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { CHAT_MODEL_PORT } from '../src/chat/domain/chat.js';
import type { ChatModelInput, ChatModelPort } from '../src/chat/domain/chat.js';
import {
  AGENT_CLASSIFIER_PORT,
  type AgentClassifierInput,
  type AgentClassifierPort,
} from '../src/chat/domain/agent-classifier.js';
import { ChatModelUnavailableError } from '../src/chat/domain/chat.errors.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const databaseUrl = process.env.DATABASE_URL_E2E;

if (databaseUrl) {
  process.env.DATABASE_URL = databaseUrl;
}

process.env.OLLAMA_MODEL = 'fallback-model';

type FakeMode = 'ok' | 'error' | 'unavailable';

class FakeChatModel implements ChatModelPort {
  mode: FakeMode = 'ok';
  models = ['fake-model', 'fallback-model'];
  started: (() => void) | null = null;
  release: Promise<void> = Promise.resolve();
  releaseStream: (() => void) | null = null;

  async listModels() {
    if (this.mode === 'unavailable') {
      throw new ChatModelUnavailableError();
    }

    return this.models;
  }

  async *stream(input: ChatModelInput) {
    this.started?.();
    await this.release;

    if (this.mode === 'error') {
      yield 'parcial';
      throw new Error('Falha simulada do modelo.');
    }

    for (const chunk of ['Olá', ', ', 'mundo']) {
      if (input.signal.aborted) return;
      yield chunk;
    }
  }

  waitForStart() {
    return new Promise<void>((resolve) => {
      this.started = resolve;
    });
  }

  hold() {
    this.release = new Promise<void>((resolve) => {
      this.releaseStream = resolve;
    });
  }

  unhold() {
    this.releaseStream?.();
  }
}

class FakeAgentClassifier implements AgentClassifierPort {
  selectedAgentId: string | null = null;
  error: Error | null = null;
  calls = 0;
  lastInput: AgentClassifierInput | null = null;

  async classify(input: AgentClassifierInput) {
    this.calls++;
    this.lastInput = input;

    if (this.error) {
      throw this.error;
    }

    return {
      agentId: this.selectedAgentId,
      reason: 'Escolha simulada do classificador.',
    };
  }
}

const describeDb = databaseUrl ? describe : describe.skip;

function parseSse(text: string) {
  return text
    .split(/\r?\n\r?\n/)
    .map((block) => {
      const lines = block.split(/\r?\n/);
      const event = lines
        .find((line) => line.startsWith('event:'))
        ?.slice('event:'.length)
        .trim();
      const data = lines
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice('data:'.length).trim())
        .join('\n');

      if (!event || !data) return null;

      return { event, data: JSON.parse(data) as Record<string, unknown> };
    })
    .filter(
      (event): event is { event: string; data: Record<string, unknown> } =>
        event !== null,
    );
}

describeDb('Agent chat (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let fakeModel: FakeChatModel;
  let fakeClassifier: FakeAgentClassifier;
  let counter = 0;

  const nextName = () => `Agente Chat ${process.pid}-${counter++}`;

  const createAgent = async (
    overrides: Record<string, unknown> = {},
    config: Record<string, unknown> = {},
  ) => {
    const response = await request(app.getHttpServer())
      .post('/agents')
      .send({
        name: nextName(),
        instructions: 'Responda de forma curta e amigável.',
        config: { model: 'fake-model', ...config },
        ...overrides,
      })
      .expect(201);

    return response.body as {
      id: string;
      status: string;
      activeConfig: { id: string; model: string | null };
    };
  };

  const createConversation = async (
    agentId: string,
    body: Record<string, unknown> = {},
  ) => {
    const response = await request(app.getHttpServer())
      .post(`/agents/${agentId}/conversations`)
      .send(body)
      .expect(201);

    return response.body as { id: string; title: string | null };
  };

  beforeAll(async () => {
    fakeModel = new FakeChatModel();
    fakeClassifier = new FakeAgentClassifier();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(CHAT_MODEL_PORT)
      .useValue(fakeModel)
      .overrideProvider(AGENT_CLASSIFIER_PORT)
      .useValue(fakeClassifier)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useWebSocketAdapter(new WsAdapter(app));
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    fakeModel.mode = 'ok';
    fakeModel.started = null;
    fakeModel.release = Promise.resolve();
    fakeModel.releaseStream = null;
    fakeClassifier.selectedAgentId = null;
    fakeClassifier.error = null;
    fakeClassifier.calls = 0;
    fakeClassifier.lastInput = null;

    await prisma.$executeRawUnsafe('TRUNCATE TABLE "agents" CASCADE');
  });

  afterAll(async () => {
    await app.close();
  });

  it('cria, lista e remove conversas de um agente', async () => {
    const agent = await createAgent();

    const created = await createConversation(agent.id, {
      title: 'Conversa de teste',
    });
    expect(created.title).toBe('Conversa de teste');

    const list = await request(app.getHttpServer())
      .get(`/agents/${agent.id}/conversations`)
      .expect(200);

    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0]).toMatchObject({
      id: created.id,
      title: 'Conversa de teste',
      messageCount: 0,
      lastMessagePreview: null,
    });

    await request(app.getHttpServer())
      .get(`/agents/${agent.id}/conversations/${created.id}`)
      .expect(200)
      .expect((response) => {
        expect(response.body.messages).toEqual([]);
      });

    await request(app.getHttpServer())
      .delete(`/agents/${agent.id}/conversations/${created.id}`)
      .expect(204);

    await request(app.getHttpServer())
      .get(`/agents/${agent.id}/conversations/${created.id}`)
      .expect(404);

    await request(app.getHttpServer())
      .delete(`/agents/${agent.id}/conversations/${created.id}`)
      .expect(404);
  });

  it('faz stream SSE, persiste mensagens e gera título automático', async () => {
    const agent = await createAgent();
    const conversation = await createConversation(agent.id);
    expect(conversation.title).toBeNull();

    const response = await request(app.getHttpServer())
      .post(`/agents/${agent.id}/conversations/${conversation.id}/messages`)
      .send({ content: 'Olá, como você está?' })
      .expect(200)
      .expect('Content-Type', /text\/event-stream/);

    const events = parseSse(response.text);
    expect(events.map((event) => event.event)).toEqual([
      'start',
      'delta',
      'delta',
      'delta',
      'done',
    ]);

    const start = events[0].data as {
      conversationId: string;
      userMessageId: string;
      assistantMessageId: string;
      model: string;
    };
    expect(start.conversationId).toBe(conversation.id);
    expect(start.model).toBe('fake-model');

    const done = events.at(-1)?.data as {
      assistantMessageId: string;
      content: string;
      model: string;
    };
    expect(done).toMatchObject({
      assistantMessageId: start.assistantMessageId,
      content: 'Olá, mundo',
      model: 'fake-model',
    });

    const detail = await request(app.getHttpServer())
      .get(`/agents/${agent.id}/conversations/${conversation.id}`)
      .expect(200);

    expect(detail.body.title).toBe('Olá, como você está?');
    expect(detail.body.messages).toHaveLength(2);
    expect(detail.body.messages[0]).toMatchObject({
      id: start.userMessageId,
      role: 'USER',
      content: 'Olá, como você está?',
      status: 'COMPLETE',
    });
    expect(detail.body.messages[1]).toMatchObject({
      id: start.assistantMessageId,
      role: 'ASSISTANT',
      content: 'Olá, mundo',
      status: 'COMPLETE',
      errorMessage: null,
      model: 'fake-model',
    });

    const list = await request(app.getHttpServer())
      .get(`/agents/${agent.id}/conversations`)
      .expect(200);

    expect(list.body.data[0]).toMatchObject({
      title: 'Olá, como você está?',
      messageCount: 2,
      lastMessagePreview: 'Olá, mundo',
    });
  });

  it('usa o modelo de fallback quando o modelo configurado não está disponível', async () => {
    const agent = await createAgent({}, { model: 'modelo-inexistente' });
    const conversation = await createConversation(agent.id);

    const response = await request(app.getHttpServer())
      .post(`/agents/${agent.id}/conversations/${conversation.id}/messages`)
      .send({ content: 'Oi' })
      .expect(200);

    const events = parseSse(response.text);
    const start = events[0].data as { model: string };
    expect(start.model).toBe('fallback-model');
  });

  it('retorna 409 para agente pausado e para agente sem configuração ativa', async () => {
    const paused = await createAgent();
    await request(app.getHttpServer())
      .patch(`/agents/${paused.id}`)
      .send({ status: 'INACTIVE' })
      .expect(200);
    const pausedConversation = await createConversation(paused.id);

    const pausedResponse = await request(app.getHttpServer())
      .post(
        `/agents/${paused.id}/conversations/${pausedConversation.id}/messages`,
      )
      .send({ content: 'Oi' })
      .expect(409);
    expect(pausedResponse.body.message).toEqual([
      'O agente está pausado e não pode conversar.',
    ]);

    const noConfig = await createAgent();
    await prisma.agentConfig.updateMany({
      where: { agentId: noConfig.id },
      data: { isActive: false },
    });
    const noConfigConversation = await createConversation(noConfig.id);

    await request(app.getHttpServer())
      .post(
        `/agents/${noConfig.id}/conversations/${noConfigConversation.id}/messages`,
      )
      .send({ content: 'Oi' })
      .expect(409);
  });

  it('retorna 503 quando nenhum modelo está disponível', async () => {
    const agent = await createAgent();
    const conversation = await createConversation(agent.id);
    fakeModel.mode = 'unavailable';

    const response = await request(app.getHttpServer())
      .post(`/agents/${agent.id}/conversations/${conversation.id}/messages`)
      .send({ content: 'Oi' })
      .expect(503);

    expect(response.body).toMatchObject({
      statusCode: 503,
      error: 'Service Unavailable',
    });
  });

  it('persiste resposta parcial como FAILED quando o modelo falha no meio do stream', async () => {
    const agent = await createAgent();
    const conversation = await createConversation(agent.id);
    fakeModel.mode = 'error';

    const response = await request(app.getHttpServer())
      .post(`/agents/${agent.id}/conversations/${conversation.id}/messages`)
      .send({ content: 'Fale algo' })
      .expect(200);

    const events = parseSse(response.text);
    expect(events.map((event) => event.event)).toEqual([
      'start',
      'delta',
      'error',
    ]);
    expect(events.at(-1)?.data).toMatchObject({
      code: 'MODEL_ERROR',
      message: 'Não foi possível gerar a resposta.',
    });

    const detail = await request(app.getHttpServer())
      .get(`/agents/${agent.id}/conversations/${conversation.id}`)
      .expect(200);

    expect(detail.body.messages).toHaveLength(2);
    expect(detail.body.messages[1]).toMatchObject({
      role: 'ASSISTANT',
      content: 'parcial',
      status: 'FAILED',
      errorMessage: 'Não foi possível gerar a resposta.',
    });
  });

  it('retorna 409 quando já existe stream em andamento na conversa', async () => {
    const agent = await createAgent();
    const conversation = await createConversation(agent.id);
    fakeModel.hold();
    const started = fakeModel.waitForStart();

    const first = request(app.getHttpServer())
      .post(`/agents/${agent.id}/conversations/${conversation.id}/messages`)
      .send({ content: 'Primeira' })
      .expect(200)
      .then((response) => response);

    await started;

    const busy = await request(app.getHttpServer())
      .post(`/agents/${agent.id}/conversations/${conversation.id}/messages`)
      .send({ content: 'Segunda' })
      .expect(409);

    expect(busy.body.message).toEqual([
      'Já existe uma resposta em andamento nesta conversa. Aguarde a conclusão.',
    ]);

    fakeModel.unhold();
    await first;
  });

  it('roteia para o único agente elegível sem chamar o classificador', async () => {
    const agent = await createAgent({ name: 'Agente Único' });

    const response = await request(app.getHttpServer())
      .post('/chat/route')
      .send({ prompt: 'Oi' })
      .expect(200);

    expect(response.body).toMatchObject({
      agentId: agent.id,
      agentName: 'Agente Único',
      selectedBy: 'SINGLE_ELIGIBLE',
    });
    expect(response.body.reason).toBeTruthy();
    expect(fakeClassifier.calls).toBe(0);
  });

  it('usa a escolha do classificador com agentes elegíveis', async () => {
    const first = await createAgent({ name: 'Agente Alpha' });
    const second = await createAgent({ name: 'Agente Beta' });
    fakeClassifier.selectedAgentId = second.id;

    const response = await request(app.getHttpServer())
      .post('/chat/route')
      .send({
        prompt: 'Quero ajuda com o Beta',
        currentAgentId: first.id,
        history: [{ role: 'USER', content: 'Contexto anterior' }],
      })
      .expect(200);

    expect(response.body).toMatchObject({
      agentId: second.id,
      agentName: 'Agente Beta',
      selectedBy: 'LLM',
      reason: 'Escolha simulada do classificador.',
    });
    expect(fakeClassifier.calls).toBe(1);
    expect(fakeClassifier.lastInput).toMatchObject({
      prompt: 'Quero ajuda com o Beta',
      currentAgentId: first.id,
      history: [{ role: 'USER', content: 'Contexto anterior' }],
    });
    expect(fakeClassifier.lastInput?.agents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: first.id, name: 'Agente Alpha' }),
        expect.objectContaining({ id: second.id, name: 'Agente Beta' }),
      ]),
    );
  });

  it('cai no fallback estável quando o classificador falha', async () => {
    const first = await createAgent({ name: 'Agente Alpha' });
    await createAgent({ name: 'Agente Beta' });
    fakeClassifier.error = new Error('Falha simulada do classificador.');

    const response = await request(app.getHttpServer())
      .post('/chat/route')
      .send({ prompt: 'Oi' })
      .expect(200);

    expect(response.body).toMatchObject({
      agentId: first.id,
      agentName: 'Agente Alpha',
      selectedBy: 'FALLBACK',
    });
  });

  it('valida o payload e retorna 404 sem agentes elegíveis', async () => {
    await request(app.getHttpServer())
      .post('/chat/route')
      .send({ prompt: '   ' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/chat/route')
      .send({ prompt: 'Oi', currentAgentId: 'nao-e-uuid' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/chat/route')
      .send({
        prompt: 'Oi',
        history: Array.from({ length: 9 }, () => ({
          role: 'USER',
          content: 'mensagem',
        })),
      })
      .expect(400);

    const noAgents = await request(app.getHttpServer())
      .post('/chat/route')
      .send({ prompt: 'Oi' })
      .expect(404);
    expect(noAgents.body.message).toBe(
      'Nenhum agente disponível para atendimento no momento.',
    );
  });

  it('valida payloads e recursos inexistentes', async () => {
    const agent = await createAgent();
    const conversation = await createConversation(agent.id);

    await request(app.getHttpServer())
      .post(`/agents/${agent.id}/conversations/${conversation.id}/messages`)
      .send({ content: '' })
      .expect(400);

    await request(app.getHttpServer())
      .post(`/agents/${agent.id}/conversations/${conversation.id}/messages`)
      .send({ content: 'x'.repeat(20_001) })
      .expect(400);

    await request(app.getHttpServer())
      .post(`/agents/${agent.id}/conversations/${conversation.id}/messages`)
      .send({ content: 'Oi', extra: true })
      .expect(400);

    await request(app.getHttpServer())
      .post('/agents/00000000-0000-0000-0000-000000000000/conversations')
      .send({})
      .expect(404);

    await request(app.getHttpServer())
      .get(
        `/agents/${agent.id}/conversations/00000000-0000-0000-0000-000000000000`,
      )
      .expect(404);
  });
});
