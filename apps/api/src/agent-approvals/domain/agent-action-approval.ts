export type AgentActionApprovalTypeValue =
  'MCP_TOOL_CALL' | 'INTERNAL_TOOL' | 'AGENT_DELEGATION';

export type AgentActionApprovalStatusValue =
  'PENDING' | 'APPROVED' | 'DENIED' | 'EXECUTED' | 'FAILED' | 'CANCELED';

export interface McpToolCallPayload {
  serverId: string;
  toolName: string;
  args: Record<string, unknown>;
}

export interface WebSearchPayload {
  tool: 'web_search_google';
  query: string;
  limit?: number;
}

export interface DelegationPayload {
  targetAgentId: string;
  message: string;
  conversationId: string;
  agentId: string;
  delegatorAgentId: string;
  delegationDepth: number;
  maxDelegationDepth: number;
}

export type AgentActionPayload =
  McpToolCallPayload | WebSearchPayload | DelegationPayload;

export interface ProposeAgentActionInput {
  conversationId: string;
  agentId: string;
  messageId?: string;
  type: AgentActionApprovalTypeValue;
  payload: AgentActionPayload;
}

export function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}
