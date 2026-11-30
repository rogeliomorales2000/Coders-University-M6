export type AgentMemoryKind = 'SUMMARY';

export interface AgentMemoryRecord {
  id: string;
  agentId: string;
  conversationId: string | null;
  kind: AgentMemoryKind;
  content: string;
  source: string;
  createdAt: Date;
}

export interface CreateAgentMemoryData {
  agentId: string;
  conversationId?: string | null;
  content: string;
  source?: string;
}
