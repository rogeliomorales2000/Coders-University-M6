export type McpTransport = 'SSE' | 'STREAMABLE_HTTP';

export interface McpCredentials {
  authorizationToken?: string | null;
  headers?: Record<string, string> | null;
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

export interface McpServerRecord {
  id: string;
  name: string;
  description: string | null;
  transport: McpTransport;
  url: string;
  hasCredentials: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface McpStoredServer extends McpServerRecord {
  credentialsCiphertext: Uint8Array | null;
}

export interface CreateMcpServerData {
  name: string;
  description: string | null;
  transport: McpTransport;
  url: string;
  credentials: McpCredentials | null;
}

export interface UpdateMcpServerData {
  name?: string;
  description?: string | null;
  transport?: McpTransport;
  url?: string;
  /** `undefined` mantém o valor atual; `null` remove; objeto substitui. */
  credentials?: McpCredentials | null;
}
