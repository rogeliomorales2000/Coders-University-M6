import type { CredentialCipher } from '../../domain/credential-cipher.js';
import type {
  McpCredentials,
  McpServerRecord,
  UpdateMcpServerData,
  CreateMcpServerData,
} from '../../domain/mcp-server.js';
import { McpServerNotFoundError } from '../../domain/mcp-server.errors.js';
import type { McpServerRepository } from '../../domain/mcp-server.repository.js';

export class CreateMcpServerUseCase {
  constructor(
    private readonly repository: McpServerRepository,
    private readonly cipher: CredentialCipher,
  ) {}

  async execute(input: CreateMcpServerData): Promise<McpServerRecord> {
    const credentialsCiphertext = input.credentials
      ? this.cipher.encrypt(input.credentials)
      : null;

    return this.repository.create({ ...input, credentialsCiphertext });
  }
}

export class ListMcpServersUseCase {
  constructor(private readonly repository: McpServerRepository) {}

  async execute(): Promise<McpServerRecord[]> {
    return this.repository.findAll();
  }
}

export class GetMcpServerUseCase {
  constructor(private readonly repository: McpServerRepository) {}

  async execute(id: string): Promise<McpServerRecord> {
    const server = await this.repository.findById(id);
    if (!server) throw new McpServerNotFoundError();
    return server;
  }
}

function mergeCredentials(
  previous: McpCredentials | null,
  input: McpCredentials,
): McpCredentials | null {
  const authorizationToken =
    input.authorizationToken === '****'
      ? (previous?.authorizationToken ?? null)
      : (input.authorizationToken ?? null);
  const headers = input.headers ?? null;

  if (!authorizationToken && !headers) return null;

  return {
    authorizationToken,
    headers,
  };
}

export class UpdateMcpServerUseCase {
  constructor(
    private readonly repository: McpServerRepository,
    private readonly cipher: CredentialCipher,
  ) {}

  async execute(
    id: string,
    input: UpdateMcpServerData,
  ): Promise<McpServerRecord> {
    const current = await this.repository.findByIdWithCredentials(id);
    if (!current) throw new McpServerNotFoundError();

    let credentialsCiphertext: Uint8Array | null | undefined;

    if (input.credentials !== undefined) {
      if (input.credentials === null) {
        credentialsCiphertext = null;
      } else {
        const previous = current.credentialsCiphertext
          ? this.cipher.decrypt(current.credentialsCiphertext)
          : null;
        const merged = mergeCredentials(previous, input.credentials);
        credentialsCiphertext = merged ? this.cipher.encrypt(merged) : null;
      }
    }

    const updated = await this.repository.update(id, {
      name: input.name,
      description: input.description,
      transport: input.transport,
      url: input.url,
      credentialsCiphertext,
    });

    if (!updated) throw new McpServerNotFoundError();
    return updated;
  }
}

export class DeleteMcpServerUseCase {
  constructor(private readonly repository: McpServerRepository) {}

  async execute(id: string): Promise<void> {
    const removed = await this.repository.delete(id);
    if (!removed) throw new McpServerNotFoundError();
  }
}
