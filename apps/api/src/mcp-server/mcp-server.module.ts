import { Module } from '@nestjs/common';
import { AgentsModule } from '../agents/agents.module.js';
import { McpHttpController } from './interface/http/mcp-http.controller.js';

@Module({
  imports: [AgentsModule],
  controllers: [McpHttpController],
})
export class McpServerModule {}
