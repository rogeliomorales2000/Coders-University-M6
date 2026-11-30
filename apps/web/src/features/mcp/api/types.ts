export type McpTransport = "SSE" | "STREAMABLE_HTTP";

export interface McpServer {
  id: string;
  name: string;
  description: string | null;
  transport: McpTransport;
  url: string;
  hasCredentials: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface McpServerList {
  data: McpServer[];
}

export interface McpCredentialsInput {
  authorizationToken?: string | null;
  headers?: Record<string, string> | null;
}

export interface CreateMcpServerInput {
  name: string;
  description: string | null;
  transport: McpTransport;
  url: string;
  credentials: McpCredentialsInput | null;
}

export interface UpdateMcpServerInput {
  name?: string;
  description?: string | null;
  transport?: McpTransport;
  url?: string;
  /** "****" mantém as credenciais atuais; null remove. */
  credentials?: McpCredentialsInput | "****" | null;
}

export interface McpTool {
  name: string;
  description: string | null;
}

export interface McpTestResult {
  serverId: string;
  transport: McpTransport;
  durationMs: number;
  tools: McpTool[];
}
