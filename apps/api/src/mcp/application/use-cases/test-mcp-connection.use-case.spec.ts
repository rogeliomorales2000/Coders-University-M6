import type { CredentialCipher } from '../../domain/credential-cipher.js';
import type { McpClientPort } from '../../domain/mcp-client.js';
import {
  McpConnectionError,
  McpServerNotFoundError,
} from '../../domain/mcp-server.errors.js';
import type {
  McpCredentials,
  McpStoredServer,
} from '../../domain/mcp-server.js';
import type { McpServerRepository } from '../../domain/mcp-server.repository.js';
import { TestMcpConnectionUseCase } from './test-mcp-connection.use-case.js';

const server: McpStoredServer = {
  id: '0a000000-0000-4000-8000-000000000001',
  name: 'GitHub',
  description: null,
  transport: 'STREAMABLE_HTTP',
  url: 'https://mcp.example.com/mcp',
  hasCredentials: false,
  createdAt: new Date('2026-11-24T12:00:00.000Z'),
  updatedAt: new Date('2026-11-24T12:00:00.000Z'),
  credentialsCiphertext: null,
};

class FakeRepository implements McpServerRepository {
  findByIdWithCredentials = vi.fn(async () => server as McpStoredServer | null);
  create = vi.fn();
  findAll = vi.fn();
  findById = vi.fn();
  update = vi.fn();
  delete = vi.fn();
}

class FakeCipher implements CredentialCipher {
  encrypt = vi.fn();
  decrypt = vi.fn((): McpCredentials => ({ authorizationToken: 'secret' }));
}

class FakeClient implements McpClientPort {
  listTools = vi.fn(async () => [
    { name: 'list_issues', description: 'Lista issues' },
  ]);
  callTool = vi.fn(async () => ({}));
}

describe('TestMcpConnectionUseCase', () => {
  it('retorna as tools descobertas', async () => {
    const useCase = new TestMcpConnectionUseCase(
      new FakeRepository(),
      new FakeCipher(),
      new FakeClient(),
    );

    const result = await useCase.execute(server.id);

    expect(result).toMatchObject({
      serverId: server.id,
      transport: 'STREAMABLE_HTTP',
    });
    expect(result.tools).toEqual([
      { name: 'list_issues', description: 'Lista issues' },
    ]);
    expect(result.durationMs).toBeGreaterThanOrEqual(0);
  });

  it('aceita lista vazia de tools', async () => {
    const client = new FakeClient();
    client.listTools = vi.fn(async () => []);
    const useCase = new TestMcpConnectionUseCase(
      new FakeRepository(),
      new FakeCipher(),
      client,
    );

    await expect(useCase.execute(server.id)).resolves.toMatchObject({
      tools: [],
    });
  });

  it('transforma falha de conexão em McpConnectionError sem detalhes', async () => {
    const client = new FakeClient();
    client.listTools = vi.fn(async () => {
      throw new Error('Bearer secret vazou na URL https://user:pass@host');
    });
    const useCase = new TestMcpConnectionUseCase(
      new FakeRepository(),
      new FakeCipher(),
      client,
    );

    try {
      await useCase.execute(server.id);
      throw new Error('Era esperado um erro de conexão.');
    } catch (error) {
      expect(error).toBeInstanceOf(McpConnectionError);
      expect((error as Error).message).not.toContain('secret');
    }
  });

  it('lança erro de domínio quando o servidor não existe', async () => {
    const repository = new FakeRepository();
    repository.findByIdWithCredentials = vi.fn(async () => null);
    const useCase = new TestMcpConnectionUseCase(
      repository,
      new FakeCipher(),
      new FakeClient(),
    );

    await expect(useCase.execute('missing')).rejects.toBeInstanceOf(
      McpServerNotFoundError,
    );
  });
});
