import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { CREDENTIAL_CIPHER } from '../mcp/domain/credential-cipher.js';
import type { CredentialCipher } from '../mcp/domain/credential-cipher.js';
import { MCP_CLIENT } from '../mcp/domain/mcp-client.js';
import type { McpClientPort } from '../mcp/domain/mcp-client.js';
import { MCP_SERVER_REPOSITORY } from '../mcp/domain/mcp-server.repository.js';
import type { McpServerRepository } from '../mcp/domain/mcp-server.repository.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { WebSearchService } from '../web-search/web-search.service.js';
import { DelegationExecutorRegistry } from './delegation-executor.registry.js';
import {
  asRecord,
  type AgentActionApprovalTypeValue,
  type AgentActionPayload,
  type DelegationPayload,
  type McpToolCallPayload,
  type ProposeAgentActionInput,
  type WebSearchPayload,
} from './domain/agent-action-approval.js';
import { AgentTelemetryService } from '../telemetry/application/agent-telemetry.service.js';

const MAX_PAYLOAD_BYTES = 16 * 1024;
const MAX_RESULT_BYTES = 64 * 1024;
const MCP_TIMEOUT_MS = 15_000;

function toJsonResult(value: unknown): Prisma.InputJsonValue {
  try {
    const serialized = JSON.stringify(value);

    if (serialized === undefined) {
      return { value: String(value) };
    }

    if (Buffer.byteLength(serialized, 'utf8') > MAX_RESULT_BYTES) {
      return {
        truncated: true,
        preview: serialized.slice(0, MAX_RESULT_BYTES),
      };
    }

    return JSON.parse(serialized) as Prisma.InputJsonValue;
  } catch {
    return { text: String(value).slice(0, MAX_RESULT_BYTES) };
  }
}

@Injectable()
export class AgentApprovalsService {
  private readonly logger = new Logger(AgentApprovalsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(MCP_SERVER_REPOSITORY)
    private readonly mcpServerRepository: McpServerRepository,
    @Inject(MCP_CLIENT) private readonly mcpClient: McpClientPort,
    @Inject(CREDENTIAL_CIPHER)
    private readonly credentialCipher: CredentialCipher,
    private readonly webSearchService: WebSearchService,
    private readonly delegationRegistry: DelegationExecutorRegistry,
    @Optional()
    @Inject(AgentTelemetryService)
    private readonly telemetry?: AgentTelemetryService | null,
  ) {}

  async propose(input: ProposeAgentActionInput) {
    const conversation = await this.prisma.conversation.findFirst({
      where: { id: input.conversationId, agentId: input.agentId },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    const serialized = JSON.stringify(input.payload);
    if (Buffer.byteLength(serialized, 'utf8') > MAX_PAYLOAD_BYTES) {
      throw new BadRequestException('Action payload is too large');
    }

    const created = await this.prisma.agentActionApprovalRequest.create({
      data: {
        conversationId: input.conversationId,
        agentId: input.agentId,
        messageId: input.messageId ?? null,
        type: input.type,
        payload: input.payload as unknown as Prisma.InputJsonValue,
        status: 'PENDING',
      },
    });

    this.logger.log(
      `Aprovação criada: ${created.id} (${created.type}) conversa=${created.conversationId}`,
    );
    void this.telemetry?.emit({
      agentId: created.agentId,
      type: 'approval.requested',
      payload: {
        approvalId: created.id,
        kind: 'action',
        approvalType: created.type,
      },
    });

    return created;
  }

  async listPending(conversationId: string) {
    return this.prisma.agentActionApprovalRequest.findMany({
      where: { conversationId, status: 'PENDING' },
      orderBy: { requestedAt: 'asc' },
    });
  }

  async approve(
    id: string,
    decidedBy = 'local-operator',
    conversationId?: string,
  ) {
    const existing = await this.getRequest(id, conversationId);

    if (existing.status !== 'PENDING') {
      throw new ConflictException(
        `Approval request is not pending (status: ${existing.status})`,
      );
    }

    const claimed = await this.prisma.agentActionApprovalRequest.updateMany({
      where: { id, status: 'PENDING' },
      data: { status: 'APPROVED', decidedAt: new Date(), decidedBy },
    });

    if (claimed.count === 0) {
      throw new ConflictException('Approval request was already resolved');
    }
    void this.telemetry?.emit({
      agentId: existing.agentId,
      type: 'approval.approved',
      payload: { approvalId: id, kind: 'action' },
    });

    const start = Date.now();

    try {
      const result = await this.execute(existing);
      const updated = await this.prisma.agentActionApprovalRequest.update({
        where: { id },
        data: {
          status: 'EXECUTED',
          result: toJsonResult(result),
          errorMessage: null,
          durationMs: Date.now() - start,
        },
      });

      this.logger.log(
        `Aprovação executada: ${id} (${existing.type}) em ${updated.durationMs}ms`,
      );

      return updated;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const updated = await this.prisma.agentActionApprovalRequest.update({
        where: { id },
        data: {
          status: 'FAILED',
          errorMessage: message.slice(0, 2000),
          durationMs: Date.now() - start,
        },
      });

      this.logger.warn(
        `Aprovação falhou: ${id} (${existing.type}): ${message}`,
      );

      return updated;
    }
  }

  async deny(
    id: string,
    decidedBy = 'local-operator',
    reason?: string,
    conversationId?: string,
  ) {
    const existing = await this.getRequest(id, conversationId);

    if (existing.status !== 'PENDING') {
      throw new ConflictException(
        `Approval request is not pending (status: ${existing.status})`,
      );
    }

    const claimed = await this.prisma.agentActionApprovalRequest.updateMany({
      where: { id, status: 'PENDING' },
      data: {
        status: 'DENIED',
        decidedAt: new Date(),
        decidedBy,
        errorMessage: reason?.trim().slice(0, 2000) ?? 'Negado pelo usuário.',
      },
    });

    if (claimed.count === 0) {
      throw new ConflictException('Approval request was already resolved');
    }

    const updated =
      await this.prisma.agentActionApprovalRequest.findUniqueOrThrow({
        where: { id },
      });
    this.logger.log(`Aprovação negada: ${id} por ${decidedBy}`);
    void this.telemetry?.emit({
      agentId: existing.agentId,
      type: 'approval.denied',
      payload: { approvalId: id, kind: 'action' },
    });
    return updated;
  }

  /**
   * Contrato para futuros schedulers: agentes com aprovação obrigatória não
   * podem executar ações automaticamente sem uma aprovação registrada.
   */
  automationRequiresApproval(
    requireApproval: boolean | null | undefined,
  ): boolean {
    return requireApproval === true;
  }

  private async getRequest(id: string, conversationId?: string) {
    const existing = await this.prisma.agentActionApprovalRequest.findUnique({
      where: { id },
    });

    if (
      !existing ||
      (conversationId && existing.conversationId !== conversationId)
    ) {
      throw new NotFoundException('Approval request not found');
    }

    return existing;
  }

  private async execute(request: {
    type: AgentActionApprovalTypeValue;
    payload: Prisma.JsonValue;
    conversationId: string;
    agentId: string;
  }) {
    const payload = asRecord(request.payload);

    switch (request.type) {
      case 'MCP_TOOL_CALL':
        return this.executeMcpTool(payload as unknown as McpToolCallPayload);
      case 'INTERNAL_TOOL':
        return this.executeInternalTool(payload as unknown as WebSearchPayload);
      case 'AGENT_DELEGATION':
        return this.delegationRegistry.execute(
          payload as unknown as DelegationPayload,
        );
      default:
        throw new BadRequestException(
          `Unsupported action approval type: ${String(request.type)}`,
        );
    }
  }

  private async executeMcpTool(payload: McpToolCallPayload) {
    const serverId = String(payload.serverId ?? '').trim();
    const toolName = String(payload.toolName ?? '').trim();
    const args = asRecord(payload.args);

    if (!serverId || !toolName) {
      throw new BadRequestException('Invalid MCP tool call payload');
    }

    const server =
      await this.mcpServerRepository.findByIdWithCredentials(serverId);
    if (!server) {
      throw new NotFoundException('MCP server not found');
    }

    const credentials = server.credentialsCiphertext
      ? this.credentialCipher.decrypt(server.credentialsCiphertext)
      : null;

    return this.mcpClient.callTool(
      {
        transport: server.transport,
        url: server.url,
        credentials,
        timeoutMs: MCP_TIMEOUT_MS,
      },
      toolName,
      args,
    );
  }

  private async executeInternalTool(payload: WebSearchPayload) {
    if (payload.tool !== 'web_search_google') {
      throw new BadRequestException(
        `Unsupported internal tool: ${String(payload.tool)}`,
      );
    }

    const query = String(payload.query ?? '').trim();
    const limit = typeof payload.limit === 'number' ? payload.limit : undefined;

    if (!query) {
      throw new BadRequestException('Invalid web search payload');
    }

    return this.webSearchService.search(query, limit ?? 5);
  }
}

export type { AgentActionPayload };
