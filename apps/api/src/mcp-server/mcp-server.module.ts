import { Module } from '@nestjs/common';
import { AgentsModule } from '../agents/agents.module.js';
import { ApiKeysModule } from '../api-keys/api-keys.module.js';
import { McpApiKeyGuard } from './interface/http/mcp-api-key.guard.js';
import { McpHttpController } from './interface/http/mcp-http.controller.js';

@Module({
  imports: [AgentsModule, ApiKeysModule],
  controllers: [McpHttpController],
  providers: [McpApiKeyGuard],
})
export class McpServerModule {}
