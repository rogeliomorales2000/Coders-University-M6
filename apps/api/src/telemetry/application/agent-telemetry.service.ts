import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PrismaAgentTelemetryRepository } from '../infrastructure/prisma-agent-telemetry.repository.js';
import type {
  TelemetryAgentSnapshot,
  TelemetrySnapshotResult,
  TelemetryState,
} from '../domain/telemetry.js';

@Injectable()
export class AgentTelemetryService {
  private readonly logger = new Logger(AgentTelemetryService.name);
  private readonly activeChatAgents = new Set<string>();
  private wsGateway: {
    broadcast: (agentId: string, payload: unknown) => void;
  } | null = null;

  constructor(
    private readonly repo: PrismaAgentTelemetryRepository,
    private readonly prisma: PrismaService,
  ) {}

  setGateway(gateway: {
    broadcast: (agentId: string, payload: unknown) => void;
  }) {
    this.wsGateway = gateway;
  }

  markChatStarted(agentId: string) {
    this.activeChatAgents.add(agentId);
  }

  markChatFinished(agentId: string) {
    this.activeChatAgents.delete(agentId);
  }

  async emit(params: {
    agentId: string;
    type: string;
    payload?: Record<string, unknown>;
  }): Promise<void> {
    try {
      const record = await this.repo.create({
        agentId: params.agentId,
        type: params.type,
        payload: params.payload ?? {},
      });
      const stateAfter = await this.computeState(params.agentId);
      const message = {
        type: 'telemetry.event',
        agentId: params.agentId,
        event: {
          type: record.type,
          payload: record.payload,
          timestamp: record.createdAt.toISOString(),
        },
        stateAfter,
      };
      this.wsGateway?.broadcast(params.agentId, message);
    } catch (err) {
      this.logger.warn(`Falha ao emitir telemetria: ${String(err)}`);
    }
  }

  private async computeState(agentId: string): Promise<TelemetryState> {
    const agent = await this.prisma.agent.findUnique({
      where: { id: agentId },
      select: { status: true },
    });
    if (!agent) return 'idle';
    if (agent.status === 'INACTIVE') return 'inactive';

    // Check pending approvals
    const [osPending, actionPending] = await Promise.all([
      this.prisma.osCommandApprovalRequest.count({
        where: { agentId, status: 'PENDING' },
      }),
      this.prisma.agentActionApprovalRequest.count({
        where: { agentId, status: 'PENDING' },
      }),
    ]);
    if (osPending > 0 || actionPending > 0) return 'waiting_approval';

    if (this.activeChatAgents.has(agentId)) return 'running';

    // Check last chat event
    const lastChat = await this.prisma.agentTelemetryEvent.findFirst({
      where: { agentId, type: { in: ['chat.failed', 'chat.completed'] } },
      orderBy: { createdAt: 'desc' },
    });
    if (lastChat?.type === 'chat.failed') return 'error';
    return 'idle';
  }

  async getSnapshot(): Promise<TelemetrySnapshotResult> {
    const agents = await this.prisma.agent.findMany({
      orderBy: { id: 'asc' },
      include: {
        configs: {
          where: { isActive: true },
          take: 1,
        },
      },
    });
    const agentIds = agents.map((a) => a.id);
    const recentMap = await this.repo.listRecentByAgents(agentIds, 10);

    // Pending counts
    const osPendingRows = await this.prisma.osCommandApprovalRequest.groupBy({
      by: ['agentId'],
      where: { status: 'PENDING' },
      _count: { id: true },
    });
    const actionCounts = await this.prisma.agentActionApprovalRequest.groupBy({
      by: ['agentId'],
      where: { status: 'PENDING' },
      _count: true,
    });
    const pendingMap = new Map<string, number>();
    for (const r of osPendingRows) {
      pendingMap.set(r.agentId, (pendingMap.get(r.agentId) ?? 0) + r._count.id);
    }
    for (const r of actionCounts) {
      pendingMap.set(r.agentId, (pendingMap.get(r.agentId) ?? 0) + r._count);
    }

    const snapshots: TelemetryAgentSnapshot[] = [];
    for (const agent of agents) {
      const pending = pendingMap.get(agent.id) ?? 0;
      let state: TelemetryState;
      if (agent.status === 'INACTIVE') {
        state = 'inactive';
      } else if (pending > 0) {
        state = 'waiting_approval';
      } else if (this.activeChatAgents.has(agent.id)) {
        state = 'running';
      } else {
        const recent = recentMap.get(agent.id) ?? [];
        const lastChatFailed = recent.find((e) => e.type === 'chat.failed');
        const lastChatCompleted = recent.find(
          (e) => e.type === 'chat.completed',
        );
        if (
          lastChatFailed &&
          (!lastChatCompleted ||
            lastChatFailed.createdAt > lastChatCompleted.createdAt)
        ) {
          state = 'error';
        } else {
          state = 'idle';
        }
      }
      const recent = (recentMap.get(agent.id) ?? []).slice(0, 10).map((e) => ({
        type: e.type,
        timestamp: e.createdAt.toISOString(),
        payloadSummary: summarizePayload(e.type, e.payload),
      }));
      const lastEvent = recent[0] ?? null;
      const activeConfig = agent.configs[0] ?? null;
      snapshots.push({
        id: agent.id,
        name: agent.name,
        description: agent.description,
        status: agent.status as 'ACTIVE' | 'INACTIVE',
        activeConfig: activeConfig
          ? {
              model: activeConfig.model,
              triggerType: activeConfig.triggerType as 'MANUAL' | 'CRON',
              cronExpression: activeConfig.cronExpression,
              timezone: activeConfig.timezone,
              requireApproval: activeConfig.requireApproval,
            }
          : null,
        instructionsPreview:
          agent.instructions.length > 500
            ? agent.instructions.slice(0, 500) + '…'
            : agent.instructions,
        state,
        lastEvent,
        recentEvents: recent,
      });
    }
    return { generatedAt: new Date().toISOString(), agents: snapshots };
  }

  async purgeOldEvents(retentionDays: number): Promise<number> {
    const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
    return this.repo.deleteOlderThan(cutoff);
  }
}

function summarizePayload(
  type: string,
  _payload: Record<string, unknown>,
): string | undefined {
  if (type === 'chat.started') return 'Chat iniciado';
  if (type === 'chat.completed') return 'Chat concluído';
  if (type === 'chat.failed') return 'Chat falhou';
  if (type === 'approval.requested') return 'Aprovação solicitada';
  if (type === 'approval.approved') return 'Aprovação aprovada';
  if (type === 'approval.denied') return 'Aprovação negada';
  if (type === 'agent.created') return 'Agente criado';
  if (type === 'agent.updated') return 'Agente atualizado';
  if (type === 'agent.deleted') return 'Agente removido';
  if (type === 'agent.config_activated') return 'Config ativada';
  if (type === 'agent.status_changed') return 'Status alterado';
  return undefined;
}
