import {
  Client,
  SSEClientTransport,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client';
import type {
  McpClientConnectInput,
  McpClientPort,
} from '../domain/mcp-client.js';
import type { McpTool } from '../domain/mcp-server.js';

const CLIENT_NAME = 'agents-studio';
const CLIENT_VERSION = '1.0.0';

function buildTransport(input: McpClientConnectInput) {
  const url = new URL(input.url);
  const token = input.credentials?.authorizationToken?.trim();
  const headers: Record<string, string> = {
    ...input.credentials?.headers,
  };

  const options = {
    requestInit: {
      headers,
      signal: AbortSignal.timeout(input.timeoutMs),
      redirect: 'error' as const,
    },
    redirectPolicy: 'same-origin' as const,
    ...(token ? { authProvider: { token: async () => token } } : {}),
  };

  return input.transport === 'SSE'
    ? new SSEClientTransport(url, options)
    : new StreamableHTTPClientTransport(url, options);
}

export class SdkMcpClient implements McpClientPort {
  async listTools(input: McpClientConnectInput): Promise<McpTool[]> {
    const client = new Client({ name: CLIENT_NAME, version: CLIENT_VERSION });
    const transport = buildTransport(input);

    try {
      await client.connect(transport);
      const { tools } = await client.listTools();

      return tools.map((tool) => ({
        name: tool.name,
        description: tool.description ?? null,
      }));
    } finally {
      await client.close().catch(() => undefined);
    }
  }

  async callTool(
    input: McpClientConnectInput,
    toolName: string,
    args: Record<string, unknown>,
  ): Promise<unknown> {
    const client = new Client({ name: CLIENT_NAME, version: CLIENT_VERSION });
    const transport = buildTransport(input);

    try {
      await client.connect(transport);
      const result = await client.callTool({ name: toolName, arguments: args });
      return result;
    } finally {
      await client.close().catch(() => undefined);
    }
  }
}
