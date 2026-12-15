import 'dotenv/config';
import type { INestApplication } from '@nestjs/common';
import { WsAdapter } from '@nestjs/platform-ws';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { MCP_CLIENT } from '../src/mcp/domain/mcp-client.js';
import type {
  McpClientConnectInput,
  McpClientPort,
} from '../src/mcp/domain/mcp-client.js';
import type { McpTool } from '../src/mcp/domain/mcp-server.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const databaseUrl = process.env.DATABASE_URL_E2E;
if (databaseUrl) process.env.DATABASE_URL = databaseUrl;
process.env.MCP_ENCRYPTION_KEY ||=
  'K+ysbcLrCDNMZZef1h13Nsl5CmCdOtCVuAXcJSzcnuY=';

class FakeMcpClient implements McpClientPort {
  mode: 'ok' | 'fail' = 'ok';
  listTools = vi.fn((_input: McpClientConnectInput): Promise<McpTool[]> =>
    this.mode === 'ok'
      ? Promise.resolve([{ name: 'list_issues', description: 'Lista issues' }])
      : Promise.reject(new Error('servidor fora do ar')),
  );
  callTool = vi.fn(async () => ({}));
}

const describeDb = databaseUrl ? describe : describe.skip;

describeDb('MCP servers (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let client: FakeMcpClient;

  const payload = {
    name: 'GitHub',
    description: 'Repositórios',
    transport: 'STREAMABLE_HTTP',
    url: 'https://mcp.example.com/mcp',
    credentials: { authorizationToken: 'secret-token' },
  };

  beforeAll(async () => {
    client = new FakeMcpClient();
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(MCP_CLIENT)
      .useValue(client)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useWebSocketAdapter(new WsAdapter(app));
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    client.mode = 'ok';
    client.listTools.mockClear();
    await prisma.$executeRawUnsafe('TRUNCATE TABLE "mcp_servers" CASCADE');
  });

  afterAll(async () => {
    await app.close();
  });

  it('cria, lista e consulta sem devolver credenciais', async () => {
    const created = await request(app.getHttpServer())
      .post('/mcp-servers')
      .send(payload)
      .expect(201);

    expect(created.body).toMatchObject({
      name: 'GitHub',
      transport: 'STREAMABLE_HTTP',
      hasCredentials: true,
    });
    expect(created.body).not.toHaveProperty('credentials');
    expect(created.body).not.toHaveProperty('credentialsCiphertext');

    const listed = await request(app.getHttpServer())
      .get('/mcp-servers')
      .expect(200);
    expect(listed.body.data).toHaveLength(1);

    const found = await request(app.getHttpServer())
      .get(`/mcp-servers/${created.body.id}`)
      .expect(200);
    expect(found.body.name).toBe('GitHub');
  });

  it('rejeita nome duplicado independente de caixa', async () => {
    await request(app.getHttpServer())
      .post('/mcp-servers')
      .send(payload)
      .expect(201);

    await request(app.getHttpServer())
      .post('/mcp-servers')
      .send({ ...payload, name: 'github' })
      .expect(409);
  });

  it('atualiza preservando e removendo a credencial', async () => {
    const created = await request(app.getHttpServer())
      .post('/mcp-servers')
      .send(payload)
      .expect(201);

    const kept = await request(app.getHttpServer())
      .patch(`/mcp-servers/${created.body.id}`)
      .send({ credentials: '****' })
      .expect(200);
    expect(kept.body.hasCredentials).toBe(true);

    const removed = await request(app.getHttpServer())
      .patch(`/mcp-servers/${created.body.id}`)
      .send({ credentials: null })
      .expect(200);
    expect(removed.body.hasCredentials).toBe(false);
  });

  it('testa a conexão e devolve as tools', async () => {
    const created = await request(app.getHttpServer())
      .post('/mcp-servers')
      .send(payload)
      .expect(201);

    const tested = await request(app.getHttpServer())
      .post(`/mcp-servers/${created.body.id}/test`)
      .expect(200);

    expect(tested.body).toMatchObject({
      serverId: created.body.id,
      transport: 'STREAMABLE_HTTP',
    });
    expect(tested.body.tools).toEqual([
      { name: 'list_issues', description: 'Lista issues' },
    ]);
    expect(client.listTools).toHaveBeenCalledWith(
      expect.objectContaining({
        transport: 'STREAMABLE_HTTP',
        credentials: { authorizationToken: 'secret-token', headers: null },
      }),
    );
  });

  it('retorna 502 quando a conexão falha', async () => {
    client.mode = 'fail';
    const created = await request(app.getHttpServer())
      .post('/mcp-servers')
      .send(payload)
      .expect(201);

    const failed = await request(app.getHttpServer())
      .post(`/mcp-servers/${created.body.id}/test`)
      .expect(502);

    expect(failed.body.message[0]).not.toContain('servidor fora do ar');
  });

  it('retorna 404 para id inexistente e 400 para uuid inválido', async () => {
    await request(app.getHttpServer())
      .get('/mcp-servers/0a000000-0000-4000-8000-000000000099')
      .expect(404);

    await request(app.getHttpServer()).get('/mcp-servers/xyz').expect(400);
  });

  it('exclui o servidor', async () => {
    const created = await request(app.getHttpServer())
      .post('/mcp-servers')
      .send(payload)
      .expect(201);

    await request(app.getHttpServer())
      .delete(`/mcp-servers/${created.body.id}`)
      .expect(204);

    await request(app.getHttpServer())
      .get(`/mcp-servers/${created.body.id}`)
      .expect(404);
  });
});
