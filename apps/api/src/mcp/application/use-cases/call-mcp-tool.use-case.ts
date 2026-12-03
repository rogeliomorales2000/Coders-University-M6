import { Logger } from '@nestjs/common';
import type { CredentialCipher } from '../../domain/credential-cipher.js';
import type { McpClientPort } from '../../domain/mcp-client.js';
import {
  McpConnectionError,
  McpServerNotFoundError,
} from '../../domain/mcp-server.errors.js';
import type { McpServerRepository } from '../../domain/mcp-server.repository.js';

export const MCP_CALL_TOOL_TIMEOUT_MS = 30_000;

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

export type CallMcpToolInput = {
  toolName: string;
  arguments?: Record<string, unknown>;
};

export class CallMcpToolUseCase {
  private readonly logger = new Logger(CallMcpToolUseCase.name);

  constructor(
    private readonly repository: McpServerRepository,
    private readonly cipher: CredentialCipher,
    private readonly client: McpClientPort,
  ) {}

  async execute(serverId: string, input: CallMcpToolInput): Promise<unknown> {
    const server = await this.repository.findByIdWithCredentials(serverId);
    if (!server) throw new McpServerNotFoundError();

    const credentials = server.credentialsCiphertext
      ? this.cipher.decrypt(server.credentialsCiphertext)
      : null;

    try {
      return await withTimeout(
        () =>
          this.client.callTool(
            {
              transport: server.transport,
              url: server.url,
              credentials,
              timeoutMs: MCP_CALL_TOOL_TIMEOUT_MS,
            },
            input.toolName,
            input.arguments ?? {},
          ),
        MCP_CALL_TOOL_TIMEOUT_MS,
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Erro desconhecido';
      this.logger.error(
        `Falha ao chamar tool "${input.toolName}": ${message}`,
        error instanceof Error ? error.stack : undefined,
      );
      if (error instanceof Error && error.message === 'Timeout') {
        throw new McpConnectionError('Timeout ao chamar tool do servidor MCP.');
      }
      throw new McpConnectionError(
        `Falha ao chamar tool do servidor MCP: ${message}`,
      );
    }
  }
}
