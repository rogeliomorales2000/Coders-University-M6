import type {
  CreateAgentData,
  ListAgentsQuery,
  UpdateAgentData,
} from '../../domain/agent.js';
import type { AgentRepository } from '../../domain/agent.repository.js';
import { AgentNotFoundError } from '../../domain/agent.errors.js';

export class CreateAgentUseCase {
  constructor(private readonly repository: AgentRepository) {}

  async execute(input: CreateAgentData) {
    return this.repository.create(input);
  }
}

export class ListAgentsUseCase {
  constructor(private readonly repository: AgentRepository) {}

  async execute(query: ListAgentsQuery) {
    return this.repository.list(query);
  }
}

export class GetAgentUseCase {
  constructor(private readonly repository: AgentRepository) {}

  async execute(id: string) {
    const agent = await this.repository.findById(id);

    if (!agent) {
      throw new AgentNotFoundError();
    }

    return agent;
  }
}

export class UpdateAgentUseCase {
  constructor(private readonly repository: AgentRepository) {}

  async execute(id: string, input: UpdateAgentData) {
    const agent = await this.repository.update(id, input);

    if (!agent) {
      throw new AgentNotFoundError();
    }

    return agent;
  }
}

export class DeleteAgentUseCase {
  constructor(private readonly repository: AgentRepository) {}

  async execute(id: string) {
    const deleted = await this.repository.delete(id);

    if (!deleted) {
      throw new AgentNotFoundError();
    }
  }
}
