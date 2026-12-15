import type {
  CreateAgentData,
  ListAgentsQuery,
  UpdateAgentData,
} from '../../domain/agent.js';
import type { AgentRepository } from '../../domain/agent.repository.js';
import { AgentNotFoundError } from '../../domain/agent.errors.js';
import type { AgentTelemetryService } from '../../../telemetry/application/agent-telemetry.service.js';

export class CreateAgentUseCase {
  constructor(
    private readonly repository: AgentRepository,
    private readonly telemetry?: AgentTelemetryService,
  ) {}

  async execute(input: CreateAgentData) {
    const agent = await this.repository.create(input);
    void this.telemetry?.emit({
      agentId: agent.id,
      type: 'agent.created',
      payload: { name: agent.name },
    });
    return agent;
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
  constructor(
    private readonly repository: AgentRepository,
    private readonly telemetry?: AgentTelemetryService,
  ) {}

  async execute(id: string, input: UpdateAgentData) {
    const current = await this.repository.findById(id);
    if (!current) throw new AgentNotFoundError();
    const agent = await this.repository.update(id, input);
    if (!agent) throw new AgentNotFoundError();
    if (input.status && input.status !== current.status) {
      void this.telemetry?.emit({
        agentId: id,
        type: 'agent.status_changed',
        payload: { from: current.status, to: input.status },
      });
    }
    void this.telemetry?.emit({
      agentId: id,
      type: 'agent.updated',
      payload: {},
    });
    return agent;
  }
}

export class DeleteAgentUseCase {
  constructor(
    private readonly repository: AgentRepository,
    private readonly telemetry?: AgentTelemetryService,
  ) {}

  async execute(id: string) {
    const deleted = await this.repository.delete(id);
    if (!deleted) throw new AgentNotFoundError();
    void this.telemetry?.emit({
      agentId: id,
      type: 'agent.deleted',
      payload: {},
    });
  }
}
