import { Injectable } from '@nestjs/common';
import type {
  AgentMemoryRecord,
  CreateAgentMemoryData,
} from '../domain/agent-memory.js';
import type { AgentMemoryRepository } from '../domain/agent-memory.repository.js';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class PrismaAgentMemoryRepository implements AgentMemoryRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: CreateAgentMemoryData): Promise<AgentMemoryRecord> {
    const row = await this.prisma.agentMemory.create({
      data: {
        agentId: data.agentId,
        conversationId: data.conversationId ?? null,
        kind: 'SUMMARY',
        content: data.content,
        source: data.source ?? 'MANUAL',
      },
    });
    return {
      id: row.id,
      agentId: row.agentId,
      conversationId: row.conversationId,
      kind: row.kind as 'SUMMARY',
      content: row.content,
      source: row.source,
      createdAt: row.createdAt,
    };
  }

  async listByAgent(
    agentId: string,
    limit: number,
  ): Promise<AgentMemoryRecord[]> {
    const rows = await this.prisma.agentMemory.findMany({
      where: { agentId },
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(1, limit), 50),
    });
    return rows.map((row) => ({
      id: row.id,
      agentId: row.agentId,
      conversationId: row.conversationId,
      kind: row.kind as 'SUMMARY',
      content: row.content,
      source: row.source,
      createdAt: row.createdAt,
    }));
  }
}
