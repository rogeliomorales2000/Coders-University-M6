import { Injectable } from '@nestjs/common';
import type {
  Agent as PrismaAgent,
  AgentConfig as PrismaAgentConfig,
} from '../../generated/prisma/client.js';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type {
  AgentConfigData,
  AgentConfigRecord,
  AgentRecord,
  AgentSummaryRecord,
  CreateAgentData,
  ListAgentsQuery,
  PaginatedRecords,
  UpdateAgentData,
} from '../domain/agent.js';
import type { AgentRepository } from '../domain/agent.repository.js';
import {
  AgentConfigVersionConflictError,
  AgentNameConflictError,
  AgentNotFoundError,
} from '../domain/agent.errors.js';

type AgentWithConfigs = PrismaAgent & { configs: PrismaAgentConfig[] };

function settingsToRecord(
  value: Prisma.JsonValue | null,
): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }

  return value as Record<string, unknown>;
}

function settingsToJson(value: Record<string, unknown> | null) {
  return value === null ? Prisma.JsonNull : (value as Prisma.InputJsonValue);
}

function mapConfig(config: PrismaAgentConfig): AgentConfigRecord {
  return {
    id: config.id,
    agentId: config.agentId,
    version: config.version,
    isActive: config.isActive,
    triggerType: config.triggerType,
    cronExpression: config.cronExpression,
    timezone: config.timezone,
    model: config.model,
    temperature: config.temperature,
    maxTokens: config.maxTokens,
    requireApproval: config.requireApproval,
    settings: settingsToRecord(config.settings),
    createdAt: config.createdAt,
    updatedAt: config.updatedAt,
  };
}

function mapAgent(agent: AgentWithConfigs): AgentRecord {
  const active = agent.configs.find((config) => config.isActive) ?? null;

  return {
    id: agent.id,
    name: agent.name,
    description: agent.description,
    instructions: agent.instructions,
    status: agent.status,
    activeConfig: active ? mapConfig(active) : null,
    createdAt: agent.createdAt,
    updatedAt: agent.updatedAt,
  };
}

function mapSummary(agent: AgentWithConfigs): AgentSummaryRecord {
  const { instructions: _instructions, ...summary } = mapAgent(agent);
  return summary;
}

function mapWriteError(error: unknown): never {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  ) {
    throw new AgentNameConflictError();
  }

  throw error;
}

@Injectable()
export class PrismaAgentRepository implements AgentRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateAgentData): Promise<AgentRecord> {
    try {
      return await this.prisma.transaction(async (tx) => {
        const agent = await tx.agent.create({
          data: {
            name: input.name,
            description: input.description,
            instructions: input.instructions,
            status: input.status,
          },
        });

        const config = await tx.agentConfig.create({
          data: {
            agentId: agent.id,
            version: 1,
            isActive: true,
            ...input.config,
            settings: settingsToJson(input.config.settings),
          },
        });

        return mapAgent({ ...agent, configs: [config] });
      });
    } catch (error) {
      mapWriteError(error);
    }
  }

  async list(
    query: ListAgentsQuery,
  ): Promise<PaginatedRecords<AgentSummaryRecord>> {
    const where: Prisma.AgentWhereInput = {};

    if (query.status) where.status = query.status;
    if (query.triggerType) {
      where.configs = {
        some: { isActive: true, triggerType: query.triggerType },
      };
    }
    if (query.q?.trim()) {
      const q = query.q.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [agents, total] = await this.prisma.$transaction(
      [
        this.prisma.agent.findMany({
          where,
          include: { configs: { where: { isActive: true }, take: 1 } },
          orderBy: { createdAt: 'desc' },
          skip: (query.page - 1) * query.pageSize,
          take: query.pageSize,
        }),
        this.prisma.agent.count({ where }),
      ],
      this.prisma.transactionOptions(),
    );

    return {
      data: agents.map(mapSummary),
      total,
    };
  }

  async findById(id: string): Promise<AgentRecord | null> {
    const agent = await this.prisma.agent.findUnique({
      where: { id },
      include: { configs: { where: { isActive: true }, take: 1 } },
    });

    return agent ? mapAgent(agent) : null;
  }

  async update(
    id: string,
    input: UpdateAgentData,
  ): Promise<AgentRecord | null> {
    try {
      const agent = await this.prisma.transaction(async (tx) => {
        const updated = await tx.agent.update({
          where: { id },
          data: input,
        });

        return tx.agent.findUniqueOrThrow({
          where: { id: updated.id },
          include: { configs: { where: { isActive: true }, take: 1 } },
        });
      });

      return mapAgent(agent);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        return null;
      }

      mapWriteError(error);
    }
  }

  async delete(id: string): Promise<boolean> {
    try {
      await this.prisma.agent.delete({ where: { id } });
      return true;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        return false;
      }

      throw error;
    }
  }

  async createConfig(
    agentId: string,
    input: AgentConfigData,
  ): Promise<AgentConfigRecord> {
    try {
      return await this.prisma.transaction(async (tx) => {
        await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM agents WHERE id = ${agentId}::uuid FOR UPDATE
        `;

        const agent = await tx.agent.findUnique({
          where: { id: agentId },
          select: { id: true },
        });

        if (!agent) {
          throw new AgentNotFoundError();
        }

        const latest = await tx.agentConfig.findFirst({
          where: { agentId },
          orderBy: { version: 'desc' },
          select: { version: true },
        });

        await tx.agentConfig.updateMany({
          where: { agentId, isActive: true },
          data: { isActive: false },
        });

        const config = await tx.agentConfig.create({
          data: {
            agentId,
            version: (latest?.version ?? 0) + 1,
            isActive: true,
            ...input,
            settings: settingsToJson(input.settings),
          },
        });

        return mapConfig(config);
      });
    } catch (error) {
      if (error instanceof AgentNotFoundError) throw error;

      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2002' || error.code === 'P2034')
      ) {
        throw new AgentConfigVersionConflictError();
      }

      throw error;
    }
  }

  async listConfigs(
    agentId: string,
    page: number,
    pageSize: number,
  ): Promise<PaginatedRecords<AgentConfigRecord>> {
    const [configs, total] = await this.prisma.$transaction(
      [
        this.prisma.agentConfig.findMany({
          where: { agentId },
          orderBy: { version: 'desc' },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        this.prisma.agentConfig.count({ where: { agentId } }),
      ],
      this.prisma.transactionOptions(),
    );

    return { data: configs.map(mapConfig), total };
  }

  async activateConfig(
    agentId: string,
    configId: string,
  ): Promise<AgentConfigRecord | null> {
    return this.prisma.transaction(async (tx) => {
      await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM agents WHERE id = ${agentId}::uuid FOR UPDATE
      `;

      const config = await tx.agentConfig.findFirst({
        where: { id: configId, agentId },
      });

      if (!config) return null;
      if (config.isActive) return mapConfig(config);

      await tx.agentConfig.updateMany({
        where: { agentId, isActive: true },
        data: { isActive: false },
      });

      const activated = await tx.agentConfig.update({
        where: { id: configId },
        data: { isActive: true },
      });

      return mapConfig(activated);
    });
  }
}
