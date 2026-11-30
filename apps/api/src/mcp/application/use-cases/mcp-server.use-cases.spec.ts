import type { CredentialCipher } from '../../domain/credential-cipher.js';
import { McpServerNotFoundError } from '../../domain/mcp-server.errors.js';
import type {
  McpCredentials,
  McpServerRecord,
  McpStoredServer,
} from '../../domain/mcp-server.js';
import type { McpServerRepository } from '../../domain/mcp-server.repository.js';
import {
  CreateMcpServerUseCase,
  DeleteMcpServerUseCase,
  GetMcpServerUseCase,
  ListMcpServersUseCase,
  UpdateMcpServerUseCase,
} from './mcp-server.use-cases.js';

const now = new Date('2026-11-24T12:00:00.000Z');

function record(overrides: Partial<McpServerRecord> = {}): McpServerRecord {
  return {
    id: '0a000000-0000-4000-8000-000000000001',
    name: 'GitHub',
    description: null,
    transport: 'STREAMABLE_HTTP',
    url: 'https://mcp.example.com/mcp',
    hasCredentials: true,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function stored(overrides: Partial<McpStoredServer> = {}): McpStoredServer {
  return {
    ...record(),
    credentialsCiphertext: new Uint8Array([1, 2, 3]),
    ...overrides,
  };
}

class FakeCipher implements CredentialCipher {
  encrypt = vi.fn((value: McpCredentials) => {
    const encoded = new TextEncoder().encode(JSON.stringify(value));
    return new Uint8Array(encoded);
  });
  decrypt = vi.fn(() => ({
    authorizationToken: 'old-secret',
    headers: { 'X-Tenant': 'acme' },
  }));
}

class FakeRepository implements McpServerRepository {
  create = vi.fn(async () => record());
  findAll = vi.fn(async () => [record()]);
  findById = vi.fn(async () => record() as McpServerRecord | null);
  findByIdWithCredentials = vi.fn(
    async () => stored() as McpStoredServer | null,
  );
  update = vi.fn(async () => record());
  delete = vi.fn(async () => true);
}

describe('use-cases de servidores MCP', () => {
  it('cifra as credenciais na criação', async () => {
    const repository = new FakeRepository();
    const cipher = new FakeCipher();
    const useCase = new CreateMcpServerUseCase(repository, cipher);

    await useCase.execute({
      name: 'GitHub',
      description: null,
      transport: 'STREAMABLE_HTTP',
      url: 'https://mcp.example.com/mcp',
      credentials: { authorizationToken: 'secret' },
    });

    expect(cipher.encrypt).toHaveBeenCalledWith({
      authorizationToken: 'secret',
    });
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        credentialsCiphertext: expect.any(Uint8Array),
      }),
    );
  });

  it('mantém a credencial anterior quando o token é ****', async () => {
    const repository = new FakeRepository();
    const cipher = new FakeCipher();
    const useCase = new UpdateMcpServerUseCase(repository, cipher);

    await useCase.execute(record().id, {
      credentials: { authorizationToken: '****' },
    });

    expect(cipher.decrypt).toHaveBeenCalled();
    expect(cipher.encrypt).toHaveBeenCalledWith({
      authorizationToken: 'old-secret',
      headers: null,
    });
  });

  it('remove a credencial quando recebe null', async () => {
    const repository = new FakeRepository();
    const cipher = new FakeCipher();
    const useCase = new UpdateMcpServerUseCase(repository, cipher);

    await useCase.execute(record().id, { credentials: null });

    expect(repository.update).toHaveBeenCalledWith(
      record().id,
      expect.objectContaining({ credentialsCiphertext: null }),
    );
    expect(cipher.encrypt).not.toHaveBeenCalled();
  });

  it('lança erro quando o servidor não existe', async () => {
    const repository = new FakeRepository();
    repository.findById = vi.fn<() => Promise<McpServerRecord | null>>(
      async () => null,
    );
    repository.findByIdWithCredentials = vi.fn<
      () => Promise<McpStoredServer | null>
    >(async () => null);
    const cipher = new FakeCipher();

    await expect(
      new GetMcpServerUseCase(repository).execute('missing'),
    ).rejects.toBeInstanceOf(McpServerNotFoundError);
    await expect(
      new UpdateMcpServerUseCase(repository, cipher).execute('missing', {
        name: 'Outro',
      }),
    ).rejects.toBeInstanceOf(McpServerNotFoundError);
  });

  it('lista e exclui servidores', async () => {
    const repository = new FakeRepository();

    await expect(
      new ListMcpServersUseCase(repository).execute(),
    ).resolves.toEqual([record()]);
    await expect(
      new DeleteMcpServerUseCase(repository).execute(record().id),
    ).resolves.toBeUndefined();
    expect(repository.delete).toHaveBeenCalledWith(record().id);
  });

  it('lança erro quando a exclusão não encontra o servidor', async () => {
    const repository = new FakeRepository();
    repository.delete = vi.fn(async () => false);

    await expect(
      new DeleteMcpServerUseCase(repository).execute('missing'),
    ).rejects.toBeInstanceOf(McpServerNotFoundError);
  });
});
