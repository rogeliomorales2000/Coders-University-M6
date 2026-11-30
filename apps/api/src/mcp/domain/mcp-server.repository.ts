import type {
  CreateMcpServerData,
  McpServerRecord,
  McpStoredServer,
  UpdateMcpServerData,
} from './mcp-server.js';

export const MCP_SERVER_REPOSITORY = Symbol('MCP_SERVER_REPOSITORY');

export interface McpServerRepository {
  create(
    input: CreateMcpServerData & { credentialsCiphertext: Uint8Array | null },
  ): Promise<McpServerRecord>;
  findAll(): Promise<McpServerRecord[]>;
  findById(id: string): Promise<McpServerRecord | null>;
  findByIdWithCredentials(id: string): Promise<McpStoredServer | null>;
  update(
    id: string,
    input: Omit<UpdateMcpServerData, 'credentials'> & {
      credentialsCiphertext?: Uint8Array | null;
    },
  ): Promise<McpServerRecord | null>;
  delete(id: string): Promise<boolean>;
}
