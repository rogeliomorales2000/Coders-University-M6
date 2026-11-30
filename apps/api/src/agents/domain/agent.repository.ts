import type {
  AgentConfigData,
  AgentConfigRecord,
  AgentRecord,
  AgentStatus,
  AgentSummaryRecord,
  CreateAgentData,
  ListAgentsQuery,
  PaginatedRecords,
  UpdateAgentData,
} from './agent.js';

export const AGENT_REPOSITORY = Symbol('AGENT_REPOSITORY');

export interface AgentRepository {
  create(input: CreateAgentData): Promise<AgentRecord>;
  list(query: ListAgentsQuery): Promise<PaginatedRecords<AgentSummaryRecord>>;
  findById(id: string): Promise<AgentRecord | null>;
  update(id: string, input: UpdateAgentData): Promise<AgentRecord | null>;
  delete(id: string): Promise<boolean>;
  createConfig(
    agentId: string,
    input: AgentConfigData,
  ): Promise<AgentConfigRecord>;
  listConfigs(
    agentId: string,
    page: number,
    pageSize: number,
  ): Promise<PaginatedRecords<AgentConfigRecord>>;
  activateConfig(
    agentId: string,
    configId: string,
  ): Promise<AgentConfigRecord | null>;
}

export function normalizeAgentConfigData(
  input: Partial<AgentConfigData>,
  defaultModel: string,
): AgentConfigData {
  return {
    triggerType: input.triggerType ?? 'MANUAL',
    cronExpression: input.cronExpression ?? null,
    timezone: input.timezone ?? 'UTC',
    model: input.model?.trim() || defaultModel,
    temperature: input.temperature ?? null,
    maxTokens: input.maxTokens ?? null,
    requireApproval: input.requireApproval ?? false,
    settings: input.settings ?? null,
  };
}

export type { AgentStatus };
