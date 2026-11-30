import { Injectable } from '@nestjs/common';
import type { McpServer as PrismaMcpServer } from '../../generated/prisma/client.js';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { McpServerNameConflictError } from '../domain/mcp-server.errors.js';
import type { McpServerRecord, McpStoredServer } from '../domain/mcp-server.js';
import type {
  CreateMcpServerData,
  UpdateMcpServerData,
} from '../domain/mcp-server.js';
import type { McpServerRepository } from '../domain/mcp-server.repository.js';

type RepositoryCreateInput = CreateMcpServerData & {
  credentialsCiphertext: Uint8Array | null;
};

type RepositoryUpdateInput = Omit<UpdateMcpServerData, 'credentials'> & {
  credentialsCiphertext?: Uint8Array | null;
};

function mapServer(row: PrismaMcpServer): McpServerRecord {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    transport: row.transport,
    url: row.url,
    hasCredentials: row.credentialsCiphertext !== null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapStoredServer(row: PrismaMcpServer): McpStoredServer {
  return {
    ...mapServer(row),
    credentialsCiphertext: row.credentialsCiphertext,
  };
}

function mapWriteError(error: unknown): never {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  ) {
    throw new McpServerNameConflictError();
  }

  throw error;
}

function isMissing(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2025'
  );
}

@Injectable()
export class PrismaMcpServerRepository implements McpServerRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: RepositoryCreateInput): Promise<McpServerRecord> {
    try {
      const created = await this.prisma.mcpServer.create({
        data: {
          name: input.name,
          description: input.description,
          transport: input.transport,
          url: input.url,
          credentialsCiphertext:
            input.credentialsCiphertext as Uint8Array<ArrayBuffer> | null,
        },
      });
      return mapServer(created);
    } catch (error) {
      mapWriteError(error);
    }
  }

  async findAll(): Promise<McpServerRecord[]> {
    const rows = await this.prisma.mcpServer.findMany({
      orderBy: { name: 'asc' },
    });
    return rows.map(mapServer);
  }

  async findById(id: string): Promise<McpServerRecord | null> {
    const row = await this.prisma.mcpServer.findUnique({ where: { id } });
    return row ? mapServer(row) : null;
  }

  async findByIdWithCredentials(id: string): Promise<McpStoredServer | null> {
    const row = await this.prisma.mcpServer.findUnique({ where: { id } });
    return row ? mapStoredServer(row) : null;
  }

  async update(
    id: string,
    input: RepositoryUpdateInput,
  ): Promise<McpServerRecord | null> {
    try {
      const updated = await this.prisma.mcpServer.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.description !== undefined
            ? { description: input.description }
            : {}),
          ...(input.transport !== undefined
            ? { transport: input.transport }
            : {}),
          ...(input.url !== undefined ? { url: input.url } : {}),
          ...(input.credentialsCiphertext !== undefined
            ? {
                credentialsCiphertext:
                  input.credentialsCiphertext as Uint8Array<ArrayBuffer> | null,
              }
            : {}),
        },
      });
      return mapServer(updated);
    } catch (error) {
      if (isMissing(error)) return null;
      mapWriteError(error);
    }
  }

  async delete(id: string): Promise<boolean> {
    try {
      await this.prisma.mcpServer.delete({ where: { id } });
      return true;
    } catch (error) {
      if (isMissing(error)) return false;
      throw error;
    }
  }
}
