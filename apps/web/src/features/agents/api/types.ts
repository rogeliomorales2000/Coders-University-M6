export type AgentStatus = "ACTIVE" | "INACTIVE";
export type TriggerType = "MANUAL" | "CRON";

export interface AgentConfig {
  id: string;
  agentId?: string;
  version: number;
  isActive: boolean;
  triggerType: TriggerType;
  cronExpression: string | null;
  timezone: string;
  model: string | null;
  temperature: number | null;
  maxTokens: number | null;
  requireApproval?: boolean;
  settings: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

export interface AgentSummary {
  id: string;
  name: string;
  description: string | null;
  status: AgentStatus;
  activeConfig: AgentConfig | null;
  createdAt: string;
  updatedAt: string;
}

export interface AgentDetail extends AgentSummary {
  instructions: string;
}

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  data: T[];
  meta: PageMeta;
}

export interface ApiErrorBody {
  statusCode: number;
  message: string | string[];
  error: string;
}

export interface AgentListParams {
  page?: number;
  pageSize?: number;
  q?: string;
  status?: AgentStatus;
  triggerType?: TriggerType;
}

export interface AgentConfigInput {
  triggerType: TriggerType;
  cronExpression: string | null;
  timezone: string;
  model: string | null;
  temperature: number | null;
  maxTokens: number | null;
  requireApproval: boolean;
  settings: Record<string, unknown> | null;
}

export interface CreateAgentInput {
  name: string;
  description: string | null;
  instructions: string;
  status?: AgentStatus;
  config?: AgentConfigInput;
}

export interface UpdateAgentInput {
  name?: string;
  description?: string | null;
  instructions?: string;
  status?: AgentStatus;
}
