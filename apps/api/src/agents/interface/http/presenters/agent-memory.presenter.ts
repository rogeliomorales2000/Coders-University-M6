import type { AgentMemoryRecord } from '../../../domain/agent-memory.js';

export function presentAgentMemory(record: AgentMemoryRecord) {
  return {
    id: record.id,
    agentId: record.agentId,
    conversationId: record.conversationId,
    kind: record.kind,
    content: record.content,
    source: record.source,
    createdAt: record.createdAt.toISOString(),
  };
}
