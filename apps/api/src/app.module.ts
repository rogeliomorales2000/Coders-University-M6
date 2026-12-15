import { Module } from '@nestjs/common';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { StandardSchemaValidationPipe } from '@nestjs/common';
import { AgentApprovalsModule } from './agent-approvals/agent-approvals.module.js';
import { AgentsModule } from './agents/agents.module.js';
import { ApiKeysModule } from './api-keys/api-keys.module.js';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { ChatModule } from './chat/chat.module.js';
import { DomainExceptionFilter } from './common/domain-exception.filter.js';
import { McpModule } from './mcp/mcp.module.js';
import { McpServerModule } from './mcp-server/mcp-server.module.js';
import { OsCommandsModule } from './os-commands/os-commands.module.js';
import { PersonalAiModule } from './personal-ai/personal-ai.module.js';
import { RagModule } from './rag/rag.module.js';
import { TelemetryModule } from './telemetry/telemetry.module.js';
import { WebSearchModule } from './web-search/web-search.module.js';

@Module({
  imports: [
    AuthModule,
    ApiKeysModule,
    AgentsModule,
    AgentApprovalsModule,
    ChatModule,
    McpModule,
    McpServerModule,
    WebSearchModule,
    OsCommandsModule,
    PersonalAiModule,
    RagModule,
    TelemetryModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_FILTER,
      useClass: DomainExceptionFilter,
    },
    {
      provide: APP_PIPE,
      useClass: StandardSchemaValidationPipe,
    },
  ],
})
export class AppModule {}
