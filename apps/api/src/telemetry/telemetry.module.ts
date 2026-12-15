import { Module, OnModuleInit } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AgentTelemetryService } from './application/agent-telemetry.service.js';
import { PrismaAgentTelemetryRepository } from './infrastructure/prisma-agent-telemetry.repository.js';
import { TelemetryGateway } from './infrastructure/telemetry.gateway.js';
import { TelemetryController } from './interface/http/telemetry.controller.js';

@Module({
  imports: [
    PrismaModule,
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'dev-secret-change-me',
    }),
  ],
  controllers: [TelemetryController],
  providers: [
    PrismaAgentTelemetryRepository,
    {
      provide: 'AGENT_TELEMETRY_REPOSITORY',
      useExisting: PrismaAgentTelemetryRepository,
    },
    AgentTelemetryService,
    TelemetryGateway,
  ],
  exports: [AgentTelemetryService],
})
export class TelemetryModule implements OnModuleInit {
  private retentionTimer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly telemetry: AgentTelemetryService,
    private readonly gateway: TelemetryGateway,
  ) {}

  onModuleInit() {
    this.telemetry.setGateway(this.gateway);
    const retentionDays = Number(
      process.env.AGENT_TELEMETRY_RETENTION_DAYS ?? 7,
    );
    const days =
      Number.isFinite(retentionDays) && retentionDays >= 1 ? retentionDays : 7;
    // Run once and then every 24h
    void this.telemetry.purgeOldEvents(days).catch(() => {});
    this.retentionTimer = setInterval(
      () => {
        void this.telemetry.purgeOldEvents(days).catch(() => {});
      },
      24 * 60 * 60 * 1000,
    );
  }
}
