import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { AgentTelemetryRepository } from '../domain/telemetry.repository.js';
import type { TelemetryEventRecord } from '../domain/telemetry.js';

@Injectable()
export class PrismaAgentTelemetryRepository implements AgentTelemetryRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: {
    agentId: string;
    type: string;
    payload: Record<string, unknown>;
  }): Promise<TelemetryEventRecord> {
    const row = await this.prisma.agentTelemetryEvent.create({
      data: {
        agentId: input.agentId,
        type: input.type,
        payload: input.payload as object,
      },
    });
    return {
      id: row.id,
      agentId: row.agentId,
      type: row.type,
      payload: (row.payload as Record<string, unknown>) ?? {},
      createdAt: row.createdAt,
    };
  }

  async listRecentByAgent(
    agentId: string,
    limit: number,
  ): Promise<TelemetryEventRecord[]> {
    const rows = await this.prisma.agentTelemetryEvent.findMany({
      where: { agentId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return rows.map((r) => ({
      id: r.id,
      agentId: r.agentId,
      type: r.type,
      payload: (r.payload as Record<string, unknown>) ?? {},
      createdAt: r.createdAt,
    }));
  }

  async listRecentByAgents(
    agentIds: string[],
    limitPerAgent: number,
  ): Promise<Map<string, TelemetryEventRecord[]>> {
    const result = new Map<string, TelemetryEventRecord[]>();
    for (const id of agentIds) {
      result.set(id, await this.listRecentByAgent(id, limitPerAgent));
    }
    return result;
  }

  async deleteOlderThan(date: Date): Promise<number> {
    const res = await this.prisma.agentTelemetryEvent.deleteMany({
      where: { createdAt: { lt: date } },
    });
    return res.count;
  }
}
