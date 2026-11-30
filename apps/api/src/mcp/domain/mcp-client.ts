import type { McpCredentials, McpTool, McpTransport } from './mcp-server.js';

export const MCP_CLIENT = Symbol('MCP_CLIENT');

export interface McpClientConnectInput {
  transport: McpTransport;
  url: string;
  credentials: McpCredentials | null;
  timeoutMs: number;
}

export interface McpClientPort {
  listTools(input: McpClientConnectInput): Promise<McpTool[]>;
  callTool(
    input: McpClientConnectInput,
    toolName: string,
    args: Record<string, unknown>,
  ): Promise<unknown>;
}
