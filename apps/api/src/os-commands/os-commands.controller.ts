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
import { OsCommandsService } from './os-commands.service.js';

interface ProposeBody {
  agentId: string;
  command: string;
  reason?: string;
  messageId?: string;
}

interface DenyBody {
  reason?: string;
}

@Controller('conversations/:conversationId/os-command-approvals')
export class OsCommandsController {
  constructor(private readonly osCommandsService: OsCommandsService) {}

  @Get()
  async list(
    @Param('conversationId') conversationId: string,
    @Query('status') status?: string,
  ) {
    if (status === 'PENDING' || !status) {
      const data = await this.osCommandsService.listPending(conversationId);
      return { data };
    }
    // For now only support listing pending; can extend later
    return { data: [] };
  }

  @Post()
  async propose(
    @Param('conversationId') conversationId: string,
    @Body() body: ProposeBody,
  ) {
    const created = await this.osCommandsService.propose({
      conversationId,
      agentId: body.agentId,
      command: body.command,
      reason: body.reason,
      messageId: body.messageId,
    });
    return created;
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  async approve(@Param('id') id: string) {
    return this.osCommandsService.approve(id);
  }

  @Post(':id/deny')
  @HttpCode(HttpStatus.OK)
  async deny(@Param('id') id: string, @Body() body?: DenyBody) {
    return this.osCommandsService.deny(id, 'local-operator', body?.reason);
  }
}
