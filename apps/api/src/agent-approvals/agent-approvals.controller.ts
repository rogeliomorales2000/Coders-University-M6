import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { AgentApprovalsService } from './agent-approvals.service.js';

interface DenyBody {
  reason?: string;
}

@Controller('conversations/:conversationId/action-approvals')
export class AgentApprovalsController {
  constructor(private readonly agentApprovalsService: AgentApprovalsService) {}

  @Get()
  async list(
    @Param('conversationId') conversationId: string,
    @Query('status') status?: string,
  ) {
    if (status === 'PENDING' || !status) {
      const data = await this.agentApprovalsService.listPending(conversationId);
      return { data };
    }

    return { data: [] };
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  async approve(
    @Param('conversationId') conversationId: string,
    @Param('id') id: string,
  ) {
    return this.agentApprovalsService.approve(
      id,
      'local-operator',
      conversationId,
    );
  }

  @Post(':id/deny')
  @HttpCode(HttpStatus.OK)
  async deny(
    @Param('conversationId') conversationId: string,
    @Param('id') id: string,
    @Body() body?: DenyBody,
  ) {
    return this.agentApprovalsService.deny(
      id,
      'local-operator',
      body?.reason,
      conversationId,
    );
  }
}
