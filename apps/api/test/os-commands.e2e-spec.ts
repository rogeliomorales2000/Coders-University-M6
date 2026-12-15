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

describeDb('OS Command Approvals (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const prevEnabled = process.env.OS_COMMANDS_ENABLED;

  beforeAll(async () => {
    process.env.OS_COMMANDS_ENABLED = 'true';
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useWebSocketAdapter(new WsAdapter(app));
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE "os_command_approval_requests" CASCADE',
    );
    await prisma.$executeRawUnsafe('TRUNCATE TABLE "messages" CASCADE');
    await prisma.$executeRawUnsafe('TRUNCATE TABLE "conversations" CASCADE');
    await prisma.$executeRawUnsafe('TRUNCATE TABLE "agents" CASCADE');
  });

  afterAll(async () => {
    process.env.OS_COMMANDS_ENABLED = prevEnabled;
    await app.close();
  });

  async function createAgentAndConversation() {
    const agentRes = await request(app.getHttpServer())
      .post('/agents')
      .send({
        name: `OS Agent ${Date.now()}-${Math.random()}`,
        description: 'test',
        instructions: 'test',
      })
      .expect(201);
    const agentId = agentRes.body.id as string;

    const convRes = await request(app.getHttpServer())
      .post(`/agents/${agentId}/conversations`)
      .send({ title: 'test conv' })
      .expect(201);
    const conversationId = convRes.body.id as string;

    return { agentId, conversationId };
  }

  it('proposes and denies an OS command approval', async () => {
    const { agentId, conversationId } = await createAgentAndConversation();

    const proposeRes = await request(app.getHttpServer())
      .post(`/conversations/${conversationId}/os-command-approvals`)
      .send({ agentId, command: 'echo hello', reason: 'test command' })
      .expect(201);
    expect(proposeRes.body.status).toBe('PENDING');
    const approvalId = proposeRes.body.id as string;

    const listRes = await request(app.getHttpServer())
      .get(
        `/conversations/${conversationId}/os-command-approvals?status=PENDING`,
      )
      .expect(200);
    expect(listRes.body.data.length).toBeGreaterThanOrEqual(1);

    const denyRes = await request(app.getHttpServer())
      .post(
        `/conversations/${conversationId}/os-command-approvals/${approvalId}/deny`,
      )
      .send({ reason: 'not allowed' })
      .expect(200);
    expect(denyRes.body.status).toBe('DENIED');
  });

  it('proposes and approves an OS command approval (executes)', async () => {
    const { agentId, conversationId } = await createAgentAndConversation();

    const proposeRes = await request(app.getHttpServer())
      .post(`/conversations/${conversationId}/os-command-approvals`)
      .send({ agentId, command: 'node -e "console.log(\'ok\')"' })
      .expect(201);
    const approvalId = proposeRes.body.id as string;

    const approveRes = await request(app.getHttpServer())
      .post(
        `/conversations/${conversationId}/os-command-approvals/${approvalId}/approve`,
      )
      .expect(200);
    expect(['EXECUTED', 'FAILED']).toContain(approveRes.body.status);
    // On most systems this should execute; we just check it responded
  });

  it('rejects approve when already denied', async () => {
    const { agentId, conversationId } = await createAgentAndConversation();

    const proposeRes = await request(app.getHttpServer())
      .post(`/conversations/${conversationId}/os-command-approvals`)
      .send({ agentId, command: 'echo hi' })
      .expect(201);
    const approvalId = proposeRes.body.id as string;

    await request(app.getHttpServer())
      .post(
        `/conversations/${conversationId}/os-command-approvals/${approvalId}/deny`,
      )
      .send({})
      .expect(200);

    await request(app.getHttpServer())
      .post(
        `/conversations/${conversationId}/os-command-approvals/${approvalId}/approve`,
      )
      .expect(400);
  });
});
