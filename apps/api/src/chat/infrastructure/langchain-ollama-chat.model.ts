import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  AIMessage,
  HumanMessage,
  SystemMessage,
  ToolMessage,
  type BaseMessage,
} from '@langchain/core/messages';
import { ChatOllama, type ChatOllamaInput } from '@langchain/ollama';
import { tool } from '@langchain/core/tools';
import { z } from 'zod';
import type { ChatModelInput, ChatModelPort } from '../domain/chat.js';
import { ChatModelUnavailableError } from '../domain/chat.errors.js';
import { webSearchTool } from '../tools/web-search.tool.js';
import { OsCommandsService } from '../../os-commands/os-commands.service.js';
import { MCP_SERVER_REPOSITORY } from '../../mcp/domain/mcp-server.repository.js';
import type { McpServerRepository } from '../../mcp/domain/mcp-server.repository.js';
import { MCP_CLIENT } from '../../mcp/domain/mcp-client.js';
import type { McpClientPort } from '../../mcp/domain/mcp-client.js';
import { CREDENTIAL_CIPHER } from '../../mcp/domain/credential-cipher.js';
import type { CredentialCipher } from '../../mcp/domain/credential-cipher.js';
import { AGENT_REPOSITORY } from '../../agents/domain/agent.repository.js';
import type { AgentRepository } from '../../agents/domain/agent.repository.js';
import { AgentApprovalsService } from '../../agent-approvals/agent-approvals.service.js';
import {
  DelegationExecutorRegistry,
  type DelegationExecutionResult,
} from '../../agent-approvals/delegation-executor.registry.js';
import type { DelegationPayload } from '../../agent-approvals/domain/agent-action-approval.js';
import { CHAT_MODEL_FALLBACK } from '../application/tokens.js';

const NUMERIC_OPTIONS = [
  'numCtx',
  'numBatch',
  'numGpu',
  'mainGpu',
  'numThread',
  'numKeep',
  'seed',
  'topK',
  'topP',
  'tfsZ',
  'typicalP',
  'repeatLastN',
  'temperature',
  'repeatPenalty',
  'presencePenalty',
  'frequencyPenalty',
  'mirostat',
  'mirostatTau',
  'mirostatEta',
] as const;

const BOOLEAN_OPTIONS = [
  'numa',
  'lowVram',
  'f16Kv',
  'logitsAll',
  'vocabOnly',
  'useMmap',
  'useMlock',
  'embeddingOnly',
  'penalizeNewline',
] as const;

function chunkText(chunk: { content: unknown }) {
  if (typeof chunk.content === 'string') return chunk.content;

  if (Array.isArray(chunk.content)) {
    return chunk.content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (
          part &&
          typeof part === 'object' &&
          'type' in part &&
          part.type === 'text' &&
          'text' in part &&
          typeof part.text === 'string'
        ) {
          return part.text;
        }

        return '';
      })
      .join('');
  }

  return '';
}

function toMessages(input: ChatModelInput): BaseMessage[] {
  const history = input.messages.map((message) =>
    message.role === 'ASSISTANT'
      ? new AIMessage(message.content)
      : new HumanMessage(message.content),
  );

  return [new SystemMessage(input.instructions), ...history];
}

@Injectable()
export class LangChainOllamaChatModel implements ChatModelPort {
  private readonly logger = new Logger(LangChainOllamaChatModel.name);
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private modelCache: { expiresAt: number; models: string[] } | null = null;

  constructor(
    private readonly osCommandsService: OsCommandsService,
    @Inject(MCP_SERVER_REPOSITORY)
    private readonly mcpServerRepository: McpServerRepository,
    @Inject(MCP_CLIENT)
    private readonly mcpClient: McpClientPort,
    @Inject(CREDENTIAL_CIPHER)
    private readonly credentialCipher: CredentialCipher,
    @Inject(AGENT_REPOSITORY)
    private readonly agentRepository: AgentRepository,
    @Inject(CHAT_MODEL_FALLBACK)
    private readonly fallbackModel: string,
    private readonly agentApprovalsService: AgentApprovalsService,
    private readonly delegationRegistry: DelegationExecutorRegistry,
  ) {
    this.baseUrl = (process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434')
      .trim()
      .replace(/\/+$/, '');
    this.timeoutMs = Number(process.env.OLLAMA_REQUEST_TIMEOUT_MS ?? 120_000);
    this.delegationRegistry.register((payload) =>
      this.executeApprovedDelegation(payload),
    );
  }

  async listModels(): Promise<string[]> {
    if (this.modelCache && this.modelCache.expiresAt > Date.now()) {
      return this.modelCache.models;
    }

    try {
      const response = await fetch(`${this.baseUrl}/api/tags`, {
        signal: AbortSignal.timeout(5_000),
      });

      if (!response.ok) {
        throw new Error(`Ollama respondeu ${response.status}.`);
      }

      const body = (await response.json()) as {
        models?: Array<{ name?: string }>;
      };
      const models = (body.models ?? [])
        .map((model) => model.name)
        .filter((name): name is string => Boolean(name));

      this.modelCache = { expiresAt: Date.now() + 30_000, models };
      return models;
    } catch (error) {
      this.logger.warn(
        `Não foi possível listar modelos do Ollama em ${this.baseUrl}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      throw new ChatModelUnavailableError();
    }
  }

  async *stream(input: ChatModelInput): AsyncIterable<string> {
    // Fallback simples sem tool loop (mantido para compatibilidade)
    const options = this.buildOptions(input);
    const model = new ChatOllama(options).bindTools([webSearchTool]);
    const signal = AbortSignal.any([
      input.signal,
      AbortSignal.timeout(this.timeoutMs),
    ]);

    const result = await model.stream(toMessages(input), { signal });

    for await (const chunk of result) {
      const text = chunkText(chunk);
      if (text) yield text;
    }
  }

  async *streamWithTools(input: ChatModelInput): AsyncIterable<string> {
    const options = this.buildOptions(input);
    const depth = input.delegationDepth ?? 0;
    const maxDepth = input.maxDelegationDepth ?? 2;

    const delegateToAgentTool = tool(
      async ({ agentId, message }) => {
        try {
          if (input.requireApproval) {
            if (
              !input.conversationId ||
              !input.agentId ||
              !(input.approvalAgentId ?? input.agentId)
            ) {
              return JSON.stringify({
                error: 'Missing conversation/agent context',
              });
            }

            const created = await this.agentApprovalsService.propose({
              conversationId: input.conversationId,
              agentId: input.approvalAgentId ?? input.agentId,
              type: 'AGENT_DELEGATION',
              payload: {
                targetAgentId: String(agentId ?? ''),
                message: String(message ?? ''),
                conversationId: input.conversationId,
                agentId: input.approvalAgentId ?? input.agentId,
                delegatorAgentId: input.agentId,
                delegationDepth: depth,
                maxDelegationDepth: maxDepth,
              },
            });

            return JSON.stringify({
              status: 'PENDING_APPROVAL',
              id: created.id,
              type: 'AGENT_DELEGATION',
              targetAgentId: agentId,
              message:
                'Delegação proposta. Aguarde aprovação do usuário na interface.',
            });
          }

          const result = await this.runDelegation({
            targetAgentId: String(agentId ?? ''),
            message: String(message ?? ''),
            conversationId: input.conversationId,
            approvalAgentId: input.approvalAgentId ?? input.agentId,
            delegatorAgentId: input.agentId,
            delegationDepth: depth,
            maxDelegationDepth: maxDepth,
            signal: input.signal,
          });

          return JSON.stringify(result);
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          return JSON.stringify({ error: msg });
        }
      },
      {
        name: 'delegate_to_agent',
        description:
          'Delegate a question/task to another agent by agentId and get its response. Use to consult specialists. Avoid calling the same agent again.',
        schema: z.object({
          agentId: z.string().uuid().describe('ID of the agent to delegate to'),
          message: z
            .string()
            .min(1)
            .max(8000)
            .describe('The message/question to send to that agent'),
        }),
      },
    );

    const requestOsCommandTool = tool(
      async ({ command, reason }) => {
        try {
          if (!input.conversationId || !input.agentId) {
            return JSON.stringify({
              error: 'Missing conversation/agent context',
            });
          }
          const created = await this.osCommandsService.propose({
            conversationId: input.conversationId,
            agentId: input.approvalAgentId ?? input.agentId,
            command: String(command ?? ''),
            reason: reason ? String(reason) : undefined,
          });
          return JSON.stringify({
            status: 'PENDING_APPROVAL',
            id: created.id,
            command: created.command,
            message:
              'Comando proposto. Aguarde aprovação do usuário na interface.',
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          return JSON.stringify({ error: msg });
        }
      },
      {
        name: 'request_os_command',
        description:
          'Propose a shell/OS command to be executed on the server host, but only after the user approves it in the UI. Use when the user asks to run a terminal/OS command. Do not claim it was executed until approved and run.',
        schema: z.object({
          command: z
            .string()
            .min(1)
            .max(8000)
            .describe('The command to execute (shell).'),
          reason: z
            .string()
            .max(2000)
            .optional()
            .describe('Why this command is needed.'),
        }),
      },
    );

    const listMcpServersTool = tool(
      async () => {
        try {
          const servers = await this.mcpServerRepository.findAll();
          return JSON.stringify(
            servers.map((s) => ({
              id: s.id,
              name: s.name,
              description: s.description,
              transport: s.transport,
              url: s.url,
              createdAt: s.createdAt,
            })),
          );
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          return JSON.stringify({ error: msg });
        }
      },
      {
        name: 'list_mcp_servers',
        description:
          'List configured MCP servers (name, transport, url). Use to discover what MCP integrations are available.',
        schema: z.object({}),
      },
    );

    const listMcpServerToolsTool = tool(
      async ({ serverId }) => {
        try {
          const server =
            await this.mcpServerRepository.findByIdWithCredentials(serverId);
          if (!server) return JSON.stringify({ error: 'MCP server not found' });
          const credentials = server.credentialsCiphertext
            ? this.credentialCipher.decrypt(server.credentialsCiphertext)
            : null;
          const tools = await this.mcpClient.listTools({
            transport: server.transport,
            url: server.url,
            credentials,
            timeoutMs: 10000,
          });
          return JSON.stringify({
            serverId: server.id,
            serverName: server.name,
            tools,
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          return JSON.stringify({ error: `Failed to list MCP tools: ${msg}` });
        }
      },
      {
        name: 'list_mcp_server_tools',
        description:
          'List tools available on a specific MCP server by its serverId (from list_mcp_servers).',
        schema: z.object({
          serverId: z.string().uuid().describe('MCP server ID'),
        }),
      },
    );

    const callMcpToolTool = tool(
      async ({ serverId, toolName, args }) => {
        try {
          if (input.requireApproval) {
            if (!input.conversationId || !input.agentId) {
              return JSON.stringify({
                error: 'Missing conversation/agent context',
              });
            }

            const created = await this.agentApprovalsService.propose({
              conversationId: input.conversationId,
              agentId: input.approvalAgentId ?? input.agentId,
              type: 'MCP_TOOL_CALL',
              payload: {
                serverId: String(serverId ?? ''),
                toolName: String(toolName ?? ''),
                args: (args ?? {}) as Record<string, unknown>,
              },
            });

            return JSON.stringify({
              status: 'PENDING_APPROVAL',
              id: created.id,
              type: 'MCP_TOOL_CALL',
              serverId,
              toolName,
              message:
                'Chamada MCP proposta. Aguarde aprovação do usuário na interface.',
            });
          }

          const server =
            await this.mcpServerRepository.findByIdWithCredentials(serverId);
          if (!server) return JSON.stringify({ error: 'MCP server not found' });
          const credentials = server.credentialsCiphertext
            ? this.credentialCipher.decrypt(server.credentialsCiphertext)
            : null;
          const result = await this.mcpClient.callTool(
            {
              transport: server.transport,
              url: server.url,
              credentials,
              timeoutMs: 15000,
            },
            toolName,
            (args ?? {}) as Record<string, unknown>,
          );
          return JSON.stringify(result);
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          return JSON.stringify({ error: `Failed to call MCP tool: ${msg}` });
        }
      },
      {
        name: 'call_mcp_tool',
        description:
          'Call a tool on a specific MCP server. Provide serverId, toolName, and optional args (object). Use list_mcp_server_tools first to discover tool names and expected inputs.',
        schema: z.object({
          serverId: z.string().uuid().describe('MCP server ID'),
          toolName: z.string().min(1).describe('Tool name from the MCP server'),
          args: z
            .record(z.string(), z.unknown())
            .optional()
            .describe('Arguments object for the tool'),
        }),
      },
    );

    const model = new ChatOllama(options).bindTools([
      webSearchTool,
      requestOsCommandTool,
      listMcpServersTool,
      listMcpServerToolsTool,
      callMcpToolTool,
      delegateToAgentTool,
    ]);
    const signal = AbortSignal.any([
      input.signal,
      AbortSignal.timeout(this.timeoutMs),
    ]);

    let messages = toMessages(input);
    const maxToolRounds = 5;

    for (let round = 0; round < maxToolRounds; round++) {
      if (signal.aborted) return;

      const response = await model.invoke(messages, { signal });
      const toolCalls = (
        response as {
          tool_calls?: Array<{
            id?: string;
            name: string;
            args: Record<string, unknown>;
          }>;
        }
      ).tool_calls;

      if (toolCalls && toolCalls.length > 0) {
        messages = [...messages, response];
        for (const tc of toolCalls) {
          let toolResult = '';
          try {
            if (tc.name === 'web_search_google') {
              const args = (tc.args ?? {}) as {
                query?: string;
                limit?: number;
              };

              if (input.requireApproval) {
                if (!input.conversationId || !input.agentId) {
                  toolResult = JSON.stringify({
                    error: 'Missing conversation/agent context',
                  });
                } else {
                  const created = await this.agentApprovalsService.propose({
                    conversationId: input.conversationId,
                    agentId: input.approvalAgentId ?? input.agentId,
                    type: 'INTERNAL_TOOL',
                    payload: {
                      tool: 'web_search_google',
                      query: String(args.query ?? ''),
                      limit:
                        typeof args.limit === 'number' ? args.limit : undefined,
                    },
                  });
                  toolResult = JSON.stringify({
                    status: 'PENDING_APPROVAL',
                    id: created.id,
                    type: 'INTERNAL_TOOL',
                    tool: 'web_search_google',
                    message:
                      'Busca web proposta. Aguarde aprovação do usuário na interface.',
                  });
                }
              } else {
                const searchResult = await webSearchTool.invoke({
                  query: String(args.query ?? ''),
                  ...(typeof args.limit === 'number'
                    ? { limit: args.limit }
                    : {}),
                });
                toolResult =
                  typeof searchResult === 'string'
                    ? searchResult
                    : JSON.stringify(searchResult);
              }
            } else if (tc.name === 'request_os_command') {
              const args = tc.args ?? {};
              toolResult = await requestOsCommandTool.invoke(
                args as { command: string; reason?: string },
              );
            } else if (tc.name === 'list_mcp_servers') {
              toolResult = await listMcpServersTool.invoke({});
            } else if (tc.name === 'list_mcp_server_tools') {
              const args = tc.args ?? {};
              toolResult = await listMcpServerToolsTool.invoke(
                args as { serverId: string },
              );
            } else if (tc.name === 'call_mcp_tool') {
              const args = tc.args ?? {};
              toolResult = await callMcpToolTool.invoke(
                args as {
                  serverId: string;
                  toolName: string;
                  args?: Record<string, unknown>;
                },
              );
            } else if (tc.name === 'delegate_to_agent') {
              const args = tc.args ?? {};
              toolResult = await delegateToAgentTool.invoke(
                args as { agentId: string; message: string },
              );
            } else {
              toolResult = JSON.stringify({
                error: `Unknown tool: ${tc.name}`,
              });
            }
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            toolResult = JSON.stringify({ error: msg });
          }
          messages = [
            ...messages,
            new ToolMessage({
              content: toolResult,
              tool_call_id: tc.id ?? `call_${round}`,
            }),
          ];
        }
        continue;
      }

      const text =
        typeof response.content === 'string'
          ? response.content
          : chunkText({ content: response.content });
      if (text) {
        const chunkSize = 80;
        for (let i = 0; i < text.length; i += chunkSize) {
          yield text.slice(i, i + chunkSize);
        }
      }
      return;
    }
  }

  private async executeApprovedDelegation(
    payload: DelegationPayload,
  ): Promise<DelegationExecutionResult> {
    return this.runDelegation({
      targetAgentId: payload.targetAgentId,
      message: payload.message,
      conversationId: payload.conversationId,
      approvalAgentId: payload.agentId,
      delegatorAgentId: payload.delegatorAgentId,
      delegationDepth: payload.delegationDepth,
      maxDelegationDepth: payload.maxDelegationDepth,
      signal: AbortSignal.timeout(this.timeoutMs * 3),
    });
  }

  private async runDelegation(params: {
    targetAgentId: string;
    message: string;
    conversationId?: string;
    approvalAgentId?: string;
    delegatorAgentId?: string;
    delegationDepth: number;
    maxDelegationDepth: number;
    signal: AbortSignal;
  }): Promise<DelegationExecutionResult> {
    if (params.delegationDepth >= params.maxDelegationDepth) {
      throw new Error('Delegation depth limit reached');
    }

    if (params.targetAgentId === params.delegatorAgentId) {
      throw new Error('Cannot delegate to the same agent');
    }

    const target = await this.agentRepository.findById(params.targetAgentId);
    if (!target) throw new Error('Target agent not found');
    if (target.status !== 'ACTIVE')
      throw new Error('Target agent is not active');
    if (!target.activeConfig) {
      throw new Error('Target agent has no active config');
    }

    const targetModel =
      target.activeConfig.model?.trim() || this.fallbackModel.trim();
    const subInput: ChatModelInput = {
      model: targetModel,
      instructions: target.instructions,
      messages: [{ role: 'USER', content: params.message }],
      temperature: target.activeConfig.temperature,
      maxTokens: target.activeConfig.maxTokens,
      settings: target.activeConfig.settings,
      signal: params.signal,
      conversationId: params.conversationId,
      agentId: target.id,
      approvalAgentId: params.approvalAgentId ?? params.delegatorAgentId,
      requireApproval: target.activeConfig.requireApproval,
      delegationDepth: params.delegationDepth + 1,
      maxDelegationDepth: params.maxDelegationDepth,
    };

    let collected = '';
    for await (const chunk of this.streamWithTools(subInput)) {
      collected += chunk;
    }

    return {
      agentId: target.id,
      agentName: target.name,
      response: collected,
    };
  }

  private buildOptions(input: ChatModelInput): ChatOllamaInput {
    const options: Record<string, unknown> = {
      model: input.model,
      baseUrl: this.baseUrl,
      checkOrPullModel: false,
    };

    if (input.temperature !== null) options.temperature = input.temperature;
    if (input.maxTokens !== null) options.numPredict = input.maxTokens;

    const settings = input.settings ?? {};

    for (const key of NUMERIC_OPTIONS) {
      const value = settings[key];
      if (typeof value === 'number' && Number.isFinite(value)) {
        options[key] = value;
      }
    }

    for (const key of BOOLEAN_OPTIONS) {
      const value = settings[key];
      if (typeof value === 'boolean') {
        options[key] = value;
      }
    }

    if (
      Array.isArray(settings.stop) &&
      settings.stop.every((value) => typeof value === 'string')
    ) {
      options.stop = settings.stop;
    }

    if (
      typeof settings.keepAlive === 'string' ||
      typeof settings.keepAlive === 'number'
    ) {
      options.keepAlive = settings.keepAlive;
    }

    return options as ChatOllamaInput;
  }
}
