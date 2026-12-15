import {
  All,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import {
  CREATE_AGENT_USE_CASE,
  LIST_AGENTS_USE_CASE,
  UPDATE_AGENT_USE_CASE,
  AGENT_DEFAULT_MODEL,
} from '../../../agents/application/use-cases/tokens.js';
import {
  CreateAgentUseCase,
  ListAgentsUseCase,
  UpdateAgentUseCase,
} from '../../../agents/application/use-cases/agent.use-cases.js';
import { normalizeAgentConfigData } from '../../../agents/domain/agent.repository.js';
import {
  presentAgent,
  presentPaginated,
} from '../../../agents/interface/http/presenters/agent.presenter.js';
import {
  AgentConfigNotFoundError,
  AgentNameConflictError,
  AgentNotFoundError,
} from '../../../agents/domain/agent.errors.js';
import { Public } from '../../../auth/interface/http/public.decorator.js';
import { McpApiKeyGuard } from './mcp-api-key.guard.js';

@Public()
@Controller()
@UseGuards(McpApiKeyGuard)
export class McpHttpController {
  constructor(
    @Inject(LIST_AGENTS_USE_CASE)
    private readonly listAgents: ListAgentsUseCase,
    @Inject(CREATE_AGENT_USE_CASE)
    private readonly createAgent: CreateAgentUseCase,
    @Inject(UPDATE_AGENT_USE_CASE)
    private readonly updateAgent: UpdateAgentUseCase,
    @Inject(AGENT_DEFAULT_MODEL)
    private readonly defaultModel: string,
  ) {}

  @All('mcp')
  @HttpCode(HttpStatus.OK)
  async handleMcp(@Req() req: Request, @Res() res: Response) {
    const server = new McpServer({
      name: 'agents-platform-mcp',
      version: '1.0.0',
    });

    // Tool: agents_list
    server.registerTool(
      'agents_list',
      {
        description:
          'Lista agentes da plataforma com filtros e paginação (equivalente a GET /agents).',
        inputSchema: {
          q: z
            .string()
            .optional()
            .describe('Busca por texto (nome/descrição).'),
          status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
          triggerType: z.enum(['MANUAL', 'CRON']).optional(),
          page: z
            .number()
            .int()
            .min(1)
            .optional()
            .describe('Página (padrão 1).'),
          pageSize: z
            .number()
            .int()
            .min(1)
            .max(100)
            .optional()
            .describe('Itens por página (padrão 20, máx 100).'),
        },
      },
      async (args) => {
        try {
          const result = await this.listAgents.execute({
            page: args.page ?? 1,
            pageSize: args.pageSize ?? 20,
            q: args.q,
            status: args.status,
            triggerType: args.triggerType,
          });
          const payload = presentPaginated(
            result,
            args.page ?? 1,
            args.pageSize ?? 20,
            (agent) => presentAgent(agent, true, this.defaultModel),
          );
          return {
            content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
          };
        } catch (err) {
          return this.toToolError(err);
        }
      },
    );

    // Tool: agents_create
    server.registerTool(
      'agents_create',
      {
        description:
          'Cria um agente (equivalente a POST /agents). Inclui config inicial opcional.',
        inputSchema: {
          name: z.string().min(1).max(120),
          description: z.string().max(2000).nullable().optional(),
          instructions: z.string().min(1).max(20000),
          status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
          config: z
            .object({
              triggerType: z.enum(['MANUAL', 'CRON']).optional(),
              cronExpression: z.string().nullable().optional(),
              timezone: z.string().optional(),
              model: z.string().nullable().optional(),
              temperature: z.number().min(0).max(2).nullable().optional(),
              maxTokens: z
                .number()
                .int()
                .min(1)
                .max(1000000)
                .nullable()
                .optional(),
              requireApproval: z.boolean().optional(),
              settings: z.record(z.string(), z.unknown()).nullable().optional(),
            })
            .optional(),
        },
      },
      async (args) => {
        try {
          const agent = await this.createAgent.execute({
            name: args.name,
            description: args.description ?? null,
            instructions: args.instructions,
            status: (args.status as 'ACTIVE' | 'INACTIVE') ?? 'ACTIVE',
            config: normalizeAgentConfigData(
              args.config ?? {},
              this.defaultModel,
            ),
          });
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify(
                  presentAgent(agent, true, this.defaultModel),
                  null,
                  2,
                ),
              },
            ],
          };
        } catch (err) {
          return this.toToolError(err);
        }
      },
    );

    // Tool: agents_update
    server.registerTool(
      'agents_update',
      {
        description:
          'Atualiza um agente (equivalente a PATCH /agents/:id). Campos: name, description, instructions, status.',
        inputSchema: {
          id: z.string().uuid(),
          name: z.string().min(1).max(120).optional(),
          description: z.string().max(2000).nullable().optional(),
          instructions: z.string().min(1).max(20000).optional(),
          status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
        },
      },
      async (args) => {
        try {
          const { id, ...rest } = args;
          const updateData: Record<string, unknown> = {};
          if (rest.name !== undefined) updateData.name = rest.name;
          if (rest.description !== undefined)
            updateData.description = rest.description;
          if (rest.instructions !== undefined)
            updateData.instructions = rest.instructions;
          if (rest.status !== undefined) updateData.status = rest.status;
          const agent = await this.updateAgent.execute(id, updateData as never);
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify(
                  presentAgent(agent, true, this.defaultModel),
                  null,
                  2,
                ),
              },
            ],
          };
        } catch (err) {
          return this.toToolError(err);
        }
      },
    );

    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });

    res.on('close', () => {
      void transport.close().catch(() => undefined);
      void server.close().catch(() => undefined);
    });

    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  }

  private toToolError(err: unknown): {
    content: { type: 'text'; text: string }[];
    isError: true;
  } {
    if (
      err instanceof AgentNotFoundError ||
      err instanceof AgentConfigNotFoundError
    ) {
      return {
        content: [{ type: 'text', text: 'Agente não encontrado.' }],
        isError: true,
      };
    }
    if (err instanceof AgentNameConflictError) {
      return {
        content: [{ type: 'text', text: 'Já existe um agente com esse nome.' }],
        isError: true,
      };
    }
    if (err && typeof err === 'object' && 'message' in err) {
      const message = (err as { message?: unknown }).message;
      const msg = typeof message === 'string' ? message : 'Erro desconhecido.';
      return { content: [{ type: 'text', text: msg }], isError: true };
    }
    return {
      content: [
        { type: 'text', text: 'Erro interno ao processar a requisição.' },
      ],
      isError: true,
    };
  }
}
