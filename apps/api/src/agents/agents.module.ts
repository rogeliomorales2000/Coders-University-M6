import { Module } from '@nestjs/common';
import { resolveDefaultModel } from '../config/model-defaults.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { TelemetryModule } from '../telemetry/telemetry.module.js';
import { AgentTelemetryService } from '../telemetry/application/agent-telemetry.service.js';
import {
  ActivateAgentConfigUseCase,
  CreateAgentConfigUseCase,
  ListAgentConfigsUseCase,
} from './application/use-cases/agent-config.use-cases.js';
import {
  CreateAgentMemoryUseCase,
  ListAgentMemoriesUseCase,
} from './application/use-cases/agent-memory.use-cases.js';
import {
  CreateAgentUseCase,
  DeleteAgentUseCase,
  GetAgentUseCase,
  ListAgentsUseCase,
  UpdateAgentUseCase,
} from './application/use-cases/agent.use-cases.js';
import {
  ACTIVATE_AGENT_CONFIG_USE_CASE,
  AGENT_DEFAULT_MODEL,
  CREATE_AGENT_CONFIG_USE_CASE,
  CREATE_AGENT_MEMORY_USE_CASE,
  CREATE_AGENT_USE_CASE,
  DELETE_AGENT_USE_CASE,
  GET_AGENT_USE_CASE,
  LIST_AGENT_CONFIGS_USE_CASE,
  LIST_AGENT_MEMORIES_USE_CASE,
  LIST_AGENTS_USE_CASE,
  UPDATE_AGENT_USE_CASE,
} from './application/use-cases/tokens.js';
import { AGENT_REPOSITORY } from './domain/agent.repository.js';
import { AGENT_MEMORY_REPOSITORY } from './domain/agent-memory.repository.js';
import { PrismaAgentMemoryRepository } from './infrastructure/prisma-agent-memory.repository.js';
import { PrismaAgentRepository } from './infrastructure/prisma-agent.repository.js';
import { AgentsController } from './interface/http/agents.controller.js';

@Module({
  imports: [PrismaModule, TelemetryModule],
  controllers: [AgentsController],
  providers: [
    { provide: AGENT_REPOSITORY, useClass: PrismaAgentRepository },
    { provide: AGENT_MEMORY_REPOSITORY, useClass: PrismaAgentMemoryRepository },
    {
      provide: AGENT_DEFAULT_MODEL,
      useFactory: resolveDefaultModel,
    },
    {
      provide: CREATE_AGENT_USE_CASE,
      useFactory: (
        repository: PrismaAgentRepository,
        telemetry: AgentTelemetryService,
      ) => new CreateAgentUseCase(repository, telemetry),
      inject: [AGENT_REPOSITORY, AgentTelemetryService],
    },
    {
      provide: LIST_AGENTS_USE_CASE,
      useFactory: (repository: PrismaAgentRepository) =>
        new ListAgentsUseCase(repository),
      inject: [AGENT_REPOSITORY],
    },
    {
      provide: GET_AGENT_USE_CASE,
      useFactory: (repository: PrismaAgentRepository) =>
        new GetAgentUseCase(repository),
      inject: [AGENT_REPOSITORY],
    },
    {
      provide: UPDATE_AGENT_USE_CASE,
      useFactory: (
        repository: PrismaAgentRepository,
        telemetry: AgentTelemetryService,
      ) => new UpdateAgentUseCase(repository, telemetry),
      inject: [AGENT_REPOSITORY, AgentTelemetryService],
    },
    {
      provide: DELETE_AGENT_USE_CASE,
      useFactory: (
        repository: PrismaAgentRepository,
        telemetry: AgentTelemetryService,
      ) => new DeleteAgentUseCase(repository, telemetry),
      inject: [AGENT_REPOSITORY, AgentTelemetryService],
    },
    {
      provide: CREATE_AGENT_CONFIG_USE_CASE,
      useFactory: (repository: PrismaAgentRepository) =>
        new CreateAgentConfigUseCase(repository),
      inject: [AGENT_REPOSITORY],
    },
    {
      provide: LIST_AGENT_CONFIGS_USE_CASE,
      useFactory: (repository: PrismaAgentRepository) =>
        new ListAgentConfigsUseCase(repository),
      inject: [AGENT_REPOSITORY],
    },
    {
      provide: ACTIVATE_AGENT_CONFIG_USE_CASE,
      useFactory: (
        repository: PrismaAgentRepository,
        telemetry: AgentTelemetryService,
      ) => new ActivateAgentConfigUseCase(repository, telemetry),
      inject: [AGENT_REPOSITORY, AgentTelemetryService],
    },
    {
      provide: CREATE_AGENT_MEMORY_USE_CASE,
      useFactory: (
        agentRepo: PrismaAgentRepository,
        memRepo: PrismaAgentMemoryRepository,
      ) => new CreateAgentMemoryUseCase(agentRepo, memRepo),
      inject: [AGENT_REPOSITORY, AGENT_MEMORY_REPOSITORY],
    },
    {
      provide: LIST_AGENT_MEMORIES_USE_CASE,
      useFactory: (
        agentRepo: PrismaAgentRepository,
        memRepo: PrismaAgentMemoryRepository,
      ) => new ListAgentMemoriesUseCase(agentRepo, memRepo),
      inject: [AGENT_REPOSITORY, AGENT_MEMORY_REPOSITORY],
    },
  ],
  exports: [
    AGENT_REPOSITORY,
    AGENT_MEMORY_REPOSITORY,
    CREATE_AGENT_USE_CASE,
    LIST_AGENTS_USE_CASE,
    UPDATE_AGENT_USE_CASE,
    AGENT_DEFAULT_MODEL,
  ],
})
export class AgentsModule {}
