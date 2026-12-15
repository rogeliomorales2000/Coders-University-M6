import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AgentTelemetryService } from '../telemetry/application/agent-telemetry.service.js';

const execAsync = promisify(exec);

@Injectable()
export class OsCommandsService {
  private readonly logger = new Logger(OsCommandsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(AgentTelemetryService)
    private readonly telemetry?: AgentTelemetryService | null,
  ) {}

  private isEnabled(): boolean {
    return process.env.OS_COMMANDS_ENABLED === 'true';
  }

  private getTimeoutMs(): number {
    const v = Number(process.env.OS_COMMANDS_TIMEOUT_MS ?? 30000);
    return Number.isFinite(v) && v > 0 ? Math.min(v, 60000) : 30000;
  }

  private getMaxOutputChars(): number {
    const v = Number(process.env.OS_COMMANDS_MAX_OUTPUT_CHARS ?? 32768);
    return Number.isFinite(v) && v > 0 ? v : 32768;
  }

  private getCwd(): string {
    const cwd = process.env.OS_COMMANDS_CWD?.trim();
    return cwd && cwd.length > 0 ? cwd : process.cwd();
  }

  async listPending(conversationId: string) {
    return this.prisma.osCommandApprovalRequest.findMany({
      where: { conversationId, status: 'PENDING' },
      orderBy: { requestedAt: 'asc' },
    });
  }

  async propose(input: {
    conversationId: string;
    agentId: string;
    command: string;
    reason?: string;
    messageId?: string;
  }) {
    if (!this.isEnabled()) {
      throw new ForbiddenException('OS commands are disabled');
    }
    const command = input.command.trim();
    if (!command) {
      throw new BadRequestException('Command is required');
    }
    if (command.length > 8000) {
      throw new BadRequestException('Command is too long');
    }
    // Verify conversation belongs to agent
    const conversation = await this.prisma.conversation.findFirst({
      where: { id: input.conversationId, agentId: input.agentId },
    });
    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    const created = await this.prisma.osCommandApprovalRequest.create({
      data: {
        conversationId: input.conversationId,
        agentId: input.agentId,
        messageId: input.messageId ?? null,
        command,
        reason: input.reason?.trim().slice(0, 2000) ?? null,
        status: 'PENDING',
        timeoutMs: this.getTimeoutMs(),
        cwdUsed: this.getCwd(),
      },
    });
    void this.telemetry?.emit({
      agentId: input.agentId,
      type: 'approval.requested',
      payload: { approvalId: created.id, kind: 'os' },
    });
    return created;
  }

  async approve(id: string, decidedBy = 'local-operator') {
    if (!this.isEnabled()) {
      throw new ForbiddenException('OS commands are disabled');
    }
    const req = await this.prisma.osCommandApprovalRequest.findUnique({
      where: { id },
    });
    if (!req) throw new NotFoundException('Approval request not found');
    if (req.status !== 'PENDING') {
      throw new BadRequestException(
        `Request is not pending (status: ${req.status})`,
      );
    }

    void this.telemetry?.emit({
      agentId: req.agentId,
      type: 'approval.approved',
      payload: { approvalId: id, kind: 'os' },
    });
    const start = Date.now();
    const timeoutMs = req.timeoutMs ?? this.getTimeoutMs();
    const cwd = req.cwdUsed ?? this.getCwd();
    const maxChars = this.getMaxOutputChars();

    try {
      const { stdout, stderr } = await execAsync(req.command, {
        cwd,
        timeout: timeoutMs,
        maxBuffer: maxChars * 2,
        windowsHide: true,
      });
      const durationMs = Date.now() - start;
      const out = String(stdout ?? '').slice(0, maxChars);
      const err = String(stderr ?? '').slice(0, maxChars);

      return this.prisma.osCommandApprovalRequest.update({
        where: { id },
        data: {
          status: 'EXECUTED',
          decidedAt: new Date(),
          decidedBy,
          exitCode: 0,
          stdout: out || null,
          stderr: err || null,
          durationMs,
        },
      });
    } catch (error: unknown) {
      const durationMs = Date.now() - start;
      const errObj = error as {
        code?: number | string;
        stdout?: string;
        stderr?: string;
        message?: string;
        killed?: boolean;
      };
      const exitCode = typeof errObj.code === 'number' ? errObj.code : null;
      const out = String(errObj.stdout ?? '').slice(0, maxChars);
      const err = String(errObj.stderr ?? '').slice(0, maxChars);
      const errorMessage = errObj.killed
        ? 'Command timed out'
        : (errObj.message ?? 'Command failed').slice(0, 2000);

      return this.prisma.osCommandApprovalRequest.update({
        where: { id },
        data: {
          status: 'FAILED',
          decidedAt: new Date(),
          decidedBy,
          exitCode,
          stdout: out || null,
          stderr: err || null,
          errorMessage,
          durationMs,
        },
      });
    }
  }

  async deny(id: string, decidedBy = 'local-operator', reason?: string) {
    const req = await this.prisma.osCommandApprovalRequest.findUnique({
      where: { id },
    });
    if (!req) throw new NotFoundException('Approval request not found');
    if (req.status !== 'PENDING') {
      throw new BadRequestException(
        `Request is not pending (status: ${req.status})`,
      );
    }
    const updated = await this.prisma.osCommandApprovalRequest.update({
      where: { id },
      data: {
        status: 'DENIED',
        decidedAt: new Date(),
        decidedBy,
        errorMessage: reason?.trim().slice(0, 2000) ?? 'Denied by user',
      },
    });
    void this.telemetry?.emit({
      agentId: req.agentId,
      type: 'approval.denied',
      payload: { approvalId: id, kind: 'os' },
    });
    return updated;
  }
}
