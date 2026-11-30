import type {
  AgentMemoryRecord,
  CreateAgentMemoryData,
} from './agent-memory.js';

export const AGENT_MEMORY_REPOSITORY = Symbol('AGENT_MEMORY_REPOSITORY');

export interface AgentMemoryRepository {
  create(data: CreateAgentMemoryData): Promise<AgentMemoryRecord>;
  listByAgent(agentId: string, limit: number): Promise<AgentMemoryRecord[]>;
}
