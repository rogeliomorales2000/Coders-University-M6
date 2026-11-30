import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ActivateAgentConfigUseCase,
  CreateAgentConfigUseCase,
  ListAgentConfigsUseCase,
} from '../../application/use-cases/agent-config.use-cases.js';
import {
  CreateAgentMemoryUseCase,
  ListAgentMemoriesUseCase,
} from '../../application/use-cases/agent-memory.use-cases.js';
import {
  CreateAgentUseCase,
  DeleteAgentUseCase,
  GetAgentUseCase,
  ListAgentsUseCase,
  UpdateAgentUseCase,
} from '../../application/use-cases/agent.use-cases.js';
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
} from '../../application/use-cases/tokens.js';
import { normalizeAgentConfigData } from '../../domain/agent.repository.js';
import {
  presentAgent,
  presentConfig,
  presentPaginated,
} from './presenters/agent.presenter.js';
import { presentAgentMemory } from './presenters/agent-memory.presenter.js';
import {
  agentConfigSchema,
  createAgentMemorySchema,
  createAgentSchema,
  listAgentMemoriesQuerySchema,
  listAgentsSchema,
  listConfigsSchema,
  updateAgentSchema,
  uuidSchema,
  type AgentConfigInput,
  type CreateAgentInput,
  type CreateAgentMemoryInput,
  type ListAgentMemoriesQuery,
  type ListAgentsInput,
  type ListConfigsInput,
  type UpdateAgentInput,
} from './schemas/agent.schema.js';

@Controller('agents')
export class AgentsController {
  constructor(
    @Inject(CREATE_AGENT_USE_CASE)
    private readonly createAgent: CreateAgentUseCase,
    @Inject(LIST_AGENTS_USE_CASE)
    private readonly listAgents: ListAgentsUseCase,
    @Inject(GET_AGENT_USE_CASE)
    private readonly getAgent: GetAgentUseCase,
    @Inject(UPDATE_AGENT_USE_CASE)
    private readonly updateAgent: UpdateAgentUseCase,
    @Inject(DELETE_AGENT_USE_CASE)
    private readonly deleteAgent: DeleteAgentUseCase,
    @Inject(CREATE_AGENT_CONFIG_USE_CASE)
    private readonly createAgentConfig: CreateAgentConfigUseCase,
    @Inject(LIST_AGENT_CONFIGS_USE_CASE)
    private readonly listAgentConfigs: ListAgentConfigsUseCase,
    @Inject(ACTIVATE_AGENT_CONFIG_USE_CASE)
    private readonly activateAgentConfig: ActivateAgentConfigUseCase,
    @Inject(CREATE_AGENT_MEMORY_USE_CASE)
    private readonly createAgentMemory: CreateAgentMemoryUseCase,
    @Inject(LIST_AGENT_MEMORIES_USE_CASE)
    private readonly listAgentMemories: ListAgentMemoriesUseCase,
    @Inject(AGENT_DEFAULT_MODEL)
    private readonly defaultModel: string,
  ) {}

  @Post()
  async create(@Body({ schema: createAgentSchema }) input: CreateAgentInput) {
    const agent = await this.createAgent.execute({
      name: input.name,
      description: input.description,
      instructions: input.instructions,
      status: input.status,
      config: normalizeAgentConfigData(input.config ?? {}, this.defaultModel),
    });

    return presentAgent(agent, true, this.defaultModel);
  }

  @Get()
  async list(@Query({ schema: listAgentsSchema }) query: ListAgentsInput) {
    const result = await this.listAgents.execute(query);

    return presentPaginated(result, query.page, query.pageSize, (agent) =>
      presentAgent(agent),
    );
  }

  @Get(':id')
  async get(@Param('id', { schema: uuidSchema }) id: string) {
    const agent = await this.getAgent.execute(id);

    return presentAgent(agent, true, this.defaultModel);
  }

  @Patch(':id')
  async update(
    @Param('id', { schema: uuidSchema }) id: string,
    @Body({ schema: updateAgentSchema }) input: UpdateAgentInput,
  ) {
    const agent = await this.updateAgent.execute(id, input);

    return presentAgent(agent, true, this.defaultModel);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', { schema: uuidSchema }) id: string) {
    await this.deleteAgent.execute(id);
  }

  @Post(':id/configs')
  async createConfig(
    @Param('id', { schema: uuidSchema }) id: string,
    @Body({ schema: agentConfigSchema }) input: AgentConfigInput,
  ) {
    const config = await this.createAgentConfig.execute(
      id,
      normalizeAgentConfigData(input, this.defaultModel),
    );

    return presentConfig(config, this.defaultModel);
  }

  @Get(':id/configs')
  async listConfigs(
    @Param('id', { schema: uuidSchema }) id: string,
    @Query({ schema: listConfigsSchema }) query: ListConfigsInput,
  ) {
    const result = await this.listAgentConfigs.execute(
      id,
      query.page,
      query.pageSize,
    );

    return presentPaginated(result, query.page, query.pageSize, (config) =>
      presentConfig(config, this.defaultModel),
    );
  }

  @Post(':id/configs/:configId/activate')
  @HttpCode(HttpStatus.OK)
  async activateConfig(
    @Param('id', { schema: uuidSchema }) id: string,
    @Param('configId', { schema: uuidSchema }) configId: string,
  ) {
    const config = await this.activateAgentConfig.execute(id, configId);

    return presentConfig(config, this.defaultModel);
  }

  @Post(':id/memories')
  async createMemory(
    @Param('id', { schema: uuidSchema }) id: string,
    @Body({ schema: createAgentMemorySchema }) input: CreateAgentMemoryInput,
  ) {
    const memory = await this.createAgentMemory.execute(id, {
      content: input.content,
      conversationId: input.conversationId ?? null,
      source: input.source,
    });
    return presentAgentMemory(memory);
  }

  @Get(':id/memories')
  async listMemories(
    @Param('id', { schema: uuidSchema }) id: string,
    @Query({ schema: listAgentMemoriesQuerySchema })
    query: ListAgentMemoriesQuery,
  ) {
    const memories = await this.listAgentMemories.execute(id, query.limit);
    return { data: memories.map(presentAgentMemory) };
  }
}
