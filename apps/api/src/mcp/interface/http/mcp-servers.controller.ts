import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Body,
  Delete,
  Patch,
} from '@nestjs/common';
import {
  CALL_MCP_TOOL_USE_CASE,
  CREATE_MCP_SERVER_USE_CASE,
  DELETE_MCP_SERVER_USE_CASE,
  GET_MCP_SERVER_USE_CASE,
  LIST_MCP_SERVERS_USE_CASE,
  TEST_MCP_CONNECTION_USE_CASE,
  UPDATE_MCP_SERVER_USE_CASE,
} from '../../application/use-cases/tokens.js';
import { CreateMcpServerUseCase } from '../../application/use-cases/mcp-server.use-cases.js';
import { ListMcpServersUseCase } from '../../application/use-cases/mcp-server.use-cases.js';
import { GetMcpServerUseCase } from '../../application/use-cases/mcp-server.use-cases.js';
import { UpdateMcpServerUseCase } from '../../application/use-cases/mcp-server.use-cases.js';
import { DeleteMcpServerUseCase } from '../../application/use-cases/mcp-server.use-cases.js';
import { TestMcpConnectionUseCase } from '../../application/use-cases/test-mcp-connection.use-case.js';
import { CallMcpToolUseCase } from '../../application/use-cases/call-mcp-tool.use-case.js';
import {
  presentMcpServer,
  presentMcpTestResult,
} from './presenters/mcp-server.presenter.js';
import {
  callMcpToolSchema,
  createMcpServerSchema,
  mcpServerIdSchema,
  updateMcpServerSchema,
} from './schemas/mcp-server.schema.js';
import type {
  CallMcpToolInput,
  CreateMcpServerInput,
  UpdateMcpServerInput,
} from './schemas/mcp-server.schema.js';

@Controller('mcp-servers')
export class McpServersController {
  constructor(
    @Inject(CREATE_MCP_SERVER_USE_CASE)
    private readonly createServer: CreateMcpServerUseCase,
    @Inject(LIST_MCP_SERVERS_USE_CASE)
    private readonly listServers: ListMcpServersUseCase,
    @Inject(GET_MCP_SERVER_USE_CASE)
    private readonly getServer: GetMcpServerUseCase,
    @Inject(UPDATE_MCP_SERVER_USE_CASE)
    private readonly updateServer: UpdateMcpServerUseCase,
    @Inject(DELETE_MCP_SERVER_USE_CASE)
    private readonly deleteServer: DeleteMcpServerUseCase,
    @Inject(TEST_MCP_CONNECTION_USE_CASE)
    private readonly testConnection: TestMcpConnectionUseCase,
    @Inject(CALL_MCP_TOOL_USE_CASE)
    private readonly callTool: CallMcpToolUseCase,
  ) {}

  @Get()
  async list() {
    const servers = await this.listServers.execute();
    return { data: servers.map(presentMcpServer) };
  }

  @Post()
  async create(
    @Body({ schema: createMcpServerSchema }) input: CreateMcpServerInput,
  ) {
    const server = await this.createServer.execute({
      name: input.name,
      description: input.description,
      transport: input.transport,
      url: input.url,
      credentials: input.credentials,
    });
    return presentMcpServer(server);
  }

  @Get(':id')
  async get(@Param('id', { schema: mcpServerIdSchema }) id: string) {
    return presentMcpServer(await this.getServer.execute(id));
  }

  @Patch(':id')
  async update(
    @Param('id', { schema: mcpServerIdSchema }) id: string,
    @Body({ schema: updateMcpServerSchema }) input: UpdateMcpServerInput,
  ) {
    const server = await this.updateServer.execute(id, {
      name: input.name,
      description: input.description,
      transport: input.transport,
      url: input.url,
      credentials: input.credentials,
    });
    return presentMcpServer(server);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', { schema: mcpServerIdSchema }) id: string) {
    await this.deleteServer.execute(id);
  }

  @Post(':id/test')
  @HttpCode(HttpStatus.OK)
  async test(@Param('id', { schema: mcpServerIdSchema }) id: string) {
    return presentMcpTestResult(await this.testConnection.execute(id));
  }

  @Post(':id/call-tool')
  @HttpCode(HttpStatus.OK)
  async callToolEndpoint(
    @Param('id', { schema: mcpServerIdSchema }) id: string,
    @Body({ schema: callMcpToolSchema }) input: CallMcpToolInput,
  ) {
    const result = await this.callTool.execute(id, {
      toolName: input.toolName,
      arguments: input.arguments,
    });
    return { data: result };
  }
}
