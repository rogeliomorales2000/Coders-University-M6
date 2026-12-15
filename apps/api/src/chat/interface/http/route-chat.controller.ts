import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
} from '@nestjs/common';
import { RouteChatAgentUseCase } from '../../application/use-cases/route-chat-agent.use-case.js';
import { ROUTE_CHAT_AGENT_USE_CASE } from '../../application/tokens.js';
import {
  routeChatSchema,
  type RouteChatInput,
} from './schemas/route-chat.schema.js';

@Controller('chat')
export class ChatRouteController {
  constructor(
    @Inject(ROUTE_CHAT_AGENT_USE_CASE)
    private readonly routeChatAgent: RouteChatAgentUseCase,
  ) {}

  @Post('route')
  @HttpCode(HttpStatus.OK)
  async route(@Body({ schema: routeChatSchema }) input: RouteChatInput) {
    return this.routeChatAgent.execute({
      prompt: input.prompt,
      currentAgentId: input.currentAgentId,
      history: input.history,
    });
  }
}
