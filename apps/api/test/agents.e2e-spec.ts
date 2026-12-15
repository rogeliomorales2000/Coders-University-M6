import 'dotenv/config';
import type { INestApplication } from '@nestjs/common';
import { WsAdapter } from '@nestjs/platform-ws';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const databaseUrl = process.env.DATABASE_URL_E2E;

if (databaseUrl) {
  process.env.DATABASE_URL = databaseUrl;
}

const describeDb = databaseUrl ? describe : describe.skip;
const defaultModel = 'llama3.2';

process.env.OLLAMA_MODEL = defaultModel;

describeDb('Agents CRUD (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let counter = 0;

  const nextName = (prefix = 'Agente') =>
    `${prefix} ${process.pid}-${counter++}`;

  const createAgent = (overrides: Record<string, unknown> = {}) => ({
    name: nextName(),
    description: 'Agente para testes e2e.',
    instructions: 'Você é um agente de teste.',
    ...overrides,
  });

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useWebSocketAdapter(new WsAdapter(app));
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.$executeRawUnsafe('TRUNCATE TABLE "agents" CASCADE');
  });

  afterAll(async () => {
    await app.close();
  });

  it('cria agente com configuração MANUAL/UTC ativa v1 quando config é omitida', async () => {
    const response = await request(app.getHttpServer())
      .post('/agents')
      .send(createAgent())
      .expect(201);

    expect(response.body).toMatchObject({
      id: expect.any(String),
      name: expect.any(String),
      description: 'Agente para testes e2e.',
      instructions: 'Você é um agente de teste.',
      status: 'ACTIVE',
      activeConfig: {
        version: 1,
        isActive: true,
        triggerType: 'MANUAL',
        cronExpression: null,
        timezone: 'UTC',
        model: defaultModel,
        temperature: null,
        maxTokens: null,
        settings: null,
      },
    });

    const configs = await prisma.agentConfig.count({
      where: { agentId: response.body.id },
    });
    expect(configs).toBe(1);
  });

  it('cria agente com configuração CRON e retorna 409 para nome duplicado', async () => {
    const name = nextName('Cron');

    const created = await request(app.getHttpServer())
      .post('/agents')
      .send(
        createAgent({
          name,
          config: {
            triggerType: 'CRON',
            cronExpression: '0 9 * * 1-5',
            timezone: 'America/Sao_Paulo',
            model: 'llama3.2',
            temperature: 0.2,
            maxTokens: 2048,
            settings: { topP: 0.9 },
          },
        }),
      )
      .expect(201);

    expect(created.body.activeConfig).toMatchObject({
      triggerType: 'CRON',
      cronExpression: '0 9 * * 1-5',
      timezone: 'America/Sao_Paulo',
      model: 'llama3.2',
      temperature: 0.2,
      maxTokens: 2048,
      settings: { topP: 0.9 },
    });

    await request(app.getHttpServer())
      .post('/agents')
      .send(createAgent({ name }))
      .expect(409);
  });

  it('lista, detalha, atualiza e remove um agente', async () => {
    const created = await request(app.getHttpServer())
      .post('/agents')
      .send(createAgent())
      .expect(201);
    const id = created.body.id as string;

    const list = await request(app.getHttpServer())
      .get('/agents')
      .query({ page: 1, pageSize: 10 })
      .expect(200);

    expect(list.body.meta).toEqual({
      page: 1,
      pageSize: 10,
      total: 1,
      totalPages: 1,
    });
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0]).not.toHaveProperty('instructions');

    const detail = await request(app.getHttpServer())
      .get(`/agents/${id}`)
      .expect(200);

    expect(detail.body).toMatchObject({
      id,
      instructions: 'Você é um agente de teste.',
    });

    const updated = await request(app.getHttpServer())
      .patch(`/agents/${id}`)
      .send({ name: nextName('Atualizado'), status: 'INACTIVE' })
      .expect(200);

    expect(updated.body).toMatchObject({
      id,
      status: 'INACTIVE',
      instructions: 'Você é um agente de teste.',
    });

    await request(app.getHttpServer()).delete(`/agents/${id}`).expect(204);
    await request(app.getHttpServer()).get(`/agents/${id}`).expect(404);
    await request(app.getHttpServer()).delete(`/agents/${id}`).expect(404);
  });

  it('filtra por status, triggerType e busca textual', async () => {
    await request(app.getHttpServer())
      .post('/agents')
      .send(
        createAgent({
          name: 'Busca Manual',
          description: 'Descrição encontrável',
          config: { triggerType: 'MANUAL' },
        }),
      )
      .expect(201);

    await request(app.getHttpServer())
      .post('/agents')
      .send(
        createAgent({
          name: 'Busca Cron',
          status: 'INACTIVE',
          config: {
            triggerType: 'CRON',
            cronExpression: '*/5 * * * *',
          },
        }),
      )
      .expect(201);

    const byStatus = await request(app.getHttpServer())
      .get('/agents')
      .query({ status: 'INACTIVE' })
      .expect(200);
    expect(byStatus.body.data).toHaveLength(1);
    expect(byStatus.body.data[0].name).toBe('Busca Cron');

    const byTrigger = await request(app.getHttpServer())
      .get('/agents')
      .query({ triggerType: 'CRON' })
      .expect(200);
    expect(byTrigger.body.data).toHaveLength(1);
    expect(byTrigger.body.data[0].name).toBe('Busca Cron');

    const byQuery = await request(app.getHttpServer())
      .get('/agents')
      .query({ q: 'encontrável' })
      .expect(200);
    expect(byQuery.body.data).toHaveLength(1);
    expect(byQuery.body.data[0].name).toBe('Busca Manual');
  });

  it('versiona configurações e reativa uma versão anterior', async () => {
    const created = await request(app.getHttpServer())
      .post('/agents')
      .send(createAgent({ config: { temperature: 0.1 } }))
      .expect(201);
    const id = created.body.id as string;
    const v1Id = created.body.activeConfig.id as string;

    const v2 = await request(app.getHttpServer())
      .post(`/agents/${id}/configs`)
      .send({ temperature: 0.7, maxTokens: 4096, settings: { topK: 40 } })
      .expect(201);

    expect(v2.body).toMatchObject({
      version: 2,
      isActive: true,
      temperature: 0.7,
      maxTokens: 4096,
      settings: { topK: 40 },
    });

    const history = await request(app.getHttpServer())
      .get(`/agents/${id}/configs`)
      .expect(200);

    expect(history.body.meta.total).toBe(2);
    expect(
      history.body.data.map((config: { version: number }) => config.version),
    ).toEqual([2, 1]);
    expect(history.body.data[0].isActive).toBe(true);
    expect(history.body.data[1].isActive).toBe(false);

    const reactivated = await request(app.getHttpServer())
      .post(`/agents/${id}/configs/${v1Id}/activate`)
      .expect(200);

    expect(reactivated.body).toMatchObject({ version: 1, isActive: true });

    const activeCount = await prisma.agentConfig.count({
      where: { agentId: id, isActive: true },
    });
    expect(activeCount).toBe(1);

    const agent = await request(app.getHttpServer())
      .get(`/agents/${id}`)
      .expect(200);
    expect(agent.body.activeConfig.version).toBe(1);
  });

  it('retorna 400 para payloads inválidos e 404 para recursos inexistentes', async () => {
    await request(app.getHttpServer()).post('/agents').send({}).expect(400);

    await request(app.getHttpServer())
      .post('/agents')
      .send(
        createAgent({
          config: { triggerType: 'CRON', cronExpression: 'inválido' },
        }),
      )
      .expect(400);

    await request(app.getHttpServer())
      .post('/agents')
      .send(
        createAgent({
          config: { triggerType: 'MANUAL', cronExpression: '* * * * *' },
        }),
      )
      .expect(400);

    await request(app.getHttpServer())
      .post('/agents')
      .send(createAgent({ config: { timezone: 'Mars/Olympus' } }))
      .expect(400);

    await request(app.getHttpServer())
      .post('/agents')
      .send(createAgent({ config: { temperature: 3 } }))
      .expect(400);

    await request(app.getHttpServer())
      .post('/agents')
      .send(createAgent({ unknown: true }))
      .expect(400);

    await request(app.getHttpServer()).get('/agents/not-a-uuid').expect(400);
    await request(app.getHttpServer())
      .get('/agents/00000000-0000-0000-0000-000000000000')
      .expect(404);

    const created = await request(app.getHttpServer())
      .post('/agents')
      .send(createAgent())
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/agents/${created.body.id}`)
      .send({})
      .expect(400);

    await request(app.getHttpServer())
      .post(
        `/agents/${created.body.id}/configs/00000000-0000-0000-0000-000000000000/activate`,
      )
      .expect(404);
  });
});
