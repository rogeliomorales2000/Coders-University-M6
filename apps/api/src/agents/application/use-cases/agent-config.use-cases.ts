import type {
  AgentConfigData,
  AgentConfigRecord,
  PaginatedRecords,
} from '../../domain/agent.js';
import type { AgentRepository } from '../../domain/agent.repository.js';
import {
  AgentConfigNotFoundError,
  AgentNotFoundError,
} from '../../domain/agent.errors.js';
import type { AgentTelemetryService } from '../../../telemetry/application/agent-telemetry.service.js';

export class CreateAgentConfigUseCase {
  constructor(private readonly repository: AgentRepository) {}

  async execute(
    agentId: string,
    input: AgentConfigData,
  ): Promise<AgentConfigRecord> {
    const agent = await this.repository.findById(agentId);

    if (!agent) {
      throw new AgentNotFoundError();
    }

    return this.repository.createConfig(agentId, input);
  }
}

export class ListAgentConfigsUseCase {
  constructor(private readonly repository: AgentRepository) {}

  async execute(
    agentId: string,
    page: number,
    pageSize: number,
  ): Promise<PaginatedRecords<AgentConfigRecord>> {
    const agent = await this.repository.findById(agentId);

    if (!agent) {
      throw new AgentNotFoundError();
    }

    return this.repository.listConfigs(agentId, page, pageSize);
  }
}

export class ActivateAgentConfigUseCase {
  constructor(
    private readonly repository: AgentRepository,
    private readonly telemetry?: AgentTelemetryService,
  ) {}

  async execute(agentId: string, configId: string): Promise<AgentConfigRecord> {
    const agent = await this.repository.findById(agentId);

    if (!agent) {
      throw new AgentNotFoundError();
    }

    const config = await this.repository.activateConfig(agentId, configId);

    if (!config) {
      throw new AgentConfigNotFoundError();
    }

    void this.telemetry?.emit({
      agentId,
      type: 'agent.config_activated',
      payload: { configId },
    });
    return config;
  }
}
