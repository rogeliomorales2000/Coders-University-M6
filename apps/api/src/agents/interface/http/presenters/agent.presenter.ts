import { resolveDefaultModel } from '../../../../config/model-defaults.js';
import type {
  AgentConfigRecord,
  AgentRecord,
  AgentSummaryRecord,
  PaginatedRecords,
} from '../../../domain/agent.js';

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export function presentConfig(config: AgentConfigRecord, defaultModel: string) {
  return {
    id: config.id,
    agentId: config.agentId,
    version: config.version,
    isActive: config.isActive,
    triggerType: config.triggerType,
    cronExpression: config.cronExpression,
    timezone: config.timezone,
    model: config.model?.trim() || defaultModel,
    temperature: config.temperature,
    maxTokens: config.maxTokens,
    requireApproval: config.requireApproval,
    settings: config.settings,
    createdAt: config.createdAt.toISOString(),
    updatedAt: config.updatedAt.toISOString(),
  };
}

export function presentAgent(
  agent: AgentRecord | AgentSummaryRecord,
  includeInstructions = false,
  defaultModel: string = resolveDefaultModel(),
) {
  return {
    id: agent.id,
    name: agent.name,
    description: agent.description,
    ...(includeInstructions && 'instructions' in agent
      ? { instructions: agent.instructions }
      : {}),
    status: agent.status,
    activeConfig: agent.activeConfig
      ? presentConfig(agent.activeConfig, defaultModel)
      : null,
    createdAt: agent.createdAt.toISOString(),
    updatedAt: agent.updatedAt.toISOString(),
  };
}

export function pageMeta(
  page: number,
  pageSize: number,
  total: number,
): PageMeta {
  return {
    page,
    pageSize,
    total,
    totalPages: total === 0 ? 0 : Math.ceil(total / pageSize),
  };
}

export function presentPaginated<T, R>(
  result: PaginatedRecords<T>,
  page: number,
  pageSize: number,
  present: (item: T) => R,
) {
  return {
    data: result.data.map(present),
    meta: pageMeta(page, pageSize, result.total),
  };
}
