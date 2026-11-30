import type { CredentialCipher } from '../../domain/credential-cipher.js';
import type { McpClientPort } from '../../domain/mcp-client.js';
import {
  McpConnectionError,
  McpServerNotFoundError,
} from '../../domain/mcp-server.errors.js';
import type { McpTestResult, McpTool } from '../../domain/mcp-server.js';
import type { McpServerRepository } from '../../domain/mcp-server.repository.js';

export const MCP_TEST_TIMEOUT_MS = 10_000;

function withTimeout<T>(
  factory: () => Promise<T>,
  timeoutMs: number,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timeout')), timeoutMs);
    factory().then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

export class TestMcpConnectionUseCase {
  constructor(
    private readonly repository: McpServerRepository,
    private readonly cipher: CredentialCipher,
    private readonly client: McpClientPort,
  ) {}

  async execute(id: string): Promise<McpTestResult> {
    const server = await this.repository.findByIdWithCredentials(id);
    if (!server) throw new McpServerNotFoundError();

    const credentials = server.credentialsCiphertext
      ? this.cipher.decrypt(server.credentialsCiphertext)
      : null;

    const startedAt = Date.now();

    let tools: McpTool[];
    try {
      tools = await withTimeout(
        () =>
          this.client.listTools({
            transport: server.transport,
            url: server.url,
            credentials,
            timeoutMs: MCP_TEST_TIMEOUT_MS,
          }),
        MCP_TEST_TIMEOUT_MS,
      );
    } catch {
      // Não repassamos a mensagem original: ela pode conter a URL ou o token.
      throw new McpConnectionError();
    }

    return {
      serverId: server.id,
      transport: server.transport,
      durationMs: Date.now() - startedAt,
      tools,
    };
  }
}
