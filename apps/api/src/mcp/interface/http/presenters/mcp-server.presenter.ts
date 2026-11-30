import type {
  McpServerRecord,
  McpTestResult,
} from '../../../domain/mcp-server.js';

export function presentMcpServer(server: McpServerRecord) {
  return {
    id: server.id,
    name: server.name,
    description: server.description,
    transport: server.transport,
    url: server.url,
    hasCredentials: server.hasCredentials,
    createdAt: server.createdAt.toISOString(),
    updatedAt: server.updatedAt.toISOString(),
  };
}

export function presentMcpTestResult(result: McpTestResult) {
  return {
    serverId: result.serverId,
    transport: result.transport,
    durationMs: result.durationMs,
    tools: result.tools.map((tool) => ({
      name: tool.name,
      description: tool.description,
    })),
  };
}
