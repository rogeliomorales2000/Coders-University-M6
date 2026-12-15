import { Module } from '@nestjs/common';
import { McpModule } from '../mcp/mcp.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { WebSearchModule } from '../web-search/web-search.module.js';
import { TelemetryModule } from '../telemetry/telemetry.module.js';
import { AgentApprovalsController } from './agent-approvals.controller.js';
import { AgentApprovalsService } from './agent-approvals.service.js';
import { DelegationExecutorRegistry } from './delegation-executor.registry.js';

@Module({
  imports: [PrismaModule, McpModule, WebSearchModule, TelemetryModule],
  controllers: [AgentApprovalsController],
  providers: [AgentApprovalsService, DelegationExecutorRegistry],
  exports: [AgentApprovalsService, DelegationExecutorRegistry],
})
export class AgentApprovalsModule {}
