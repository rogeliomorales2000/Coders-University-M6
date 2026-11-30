import type { AgentMemoryRecord } from '../../domain/agent-memory.js';
import type { AgentMemoryRepository } from '../../domain/agent-memory.repository.js';
import { AgentNotFoundError } from '../../domain/agent.errors.js';
import type { AgentRepository } from '../../domain/agent.repository.js';

const MAX_CONTENT_LENGTH = 4000;

export class CreateAgentMemoryUseCase {
  constructor(
    private readonly agentRepository: AgentRepository,
    private readonly memoryRepository: AgentMemoryRepository,
  ) {}

  async execute(
    agentId: string,
    input: { content: string; conversationId?: string | null; source?: string },
  ): Promise<AgentMemoryRecord> {
    const agent = await this.agentRepository.findById(agentId);
    if (!agent) {
      throw new AgentNotFoundError();
    }
    const content = input.content.trim();
    if (!content) {
      throw new Error('content is required');
    }
    if (content.length > MAX_CONTENT_LENGTH) {
      throw new Error(`content exceeds ${MAX_CONTENT_LENGTH} characters`);
    }
    return this.memoryRepository.create({
      agentId,
      conversationId: input.conversationId ?? null,
      content,
      source: input.source ?? 'MANUAL',
    });
  }
}

export class ListAgentMemoriesUseCase {
  constructor(
    private readonly agentRepository: AgentRepository,
    private readonly memoryRepository: AgentMemoryRepository,
  ) {}

  async execute(agentId: string, limit: number): Promise<AgentMemoryRecord[]> {
    const agent = await this.agentRepository.findById(agentId);
    if (!agent) {
      throw new AgentNotFoundError();
    }
    return this.memoryRepository.listByAgent(agentId, limit);
  }
}
