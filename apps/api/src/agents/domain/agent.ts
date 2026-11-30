export type AgentStatus = 'ACTIVE' | 'INACTIVE';
export type TriggerType = 'MANUAL' | 'CRON';

export interface AgentConfigRecord {
  id: string;
  agentId: string;
  version: number;
  isActive: boolean;
  triggerType: TriggerType;
  cronExpression: string | null;
  timezone: string;
  model: string | null;
  temperature: number | null;
  maxTokens: number | null;
  requireApproval: boolean;
  settings: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AgentRecord {
  id: string;
  name: string;
  description: string | null;
  instructions: string;
  status: AgentStatus;
  activeConfig: AgentConfigRecord | null;
  createdAt: Date;
  updatedAt: Date;
}

export type AgentSummaryRecord = Omit<AgentRecord, 'instructions'>;

export interface AgentConfigData {
  triggerType: TriggerType;
  cronExpression: string | null;
  timezone: string;
  model: string | null;
  temperature: number | null;
  maxTokens: number | null;
  requireApproval: boolean;
  settings: Record<string, unknown> | null;
}

export interface CreateAgentData {
  name: string;
  description: string | null;
  instructions: string;
  status: AgentStatus;
  config: AgentConfigData;
}

export type UpdateAgentData = Partial<
  Pick<AgentRecord, 'name' | 'description' | 'instructions' | 'status'>
>;

export interface ListAgentsQuery {
  page: number;
  pageSize: number;
  q?: string;
  status?: AgentStatus;
  triggerType?: TriggerType;
}

export interface PaginatedRecords<T> {
  data: T[];
  total: number;
}
