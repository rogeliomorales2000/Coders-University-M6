import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  RequestMethod,
  Sse,
  SseSignal,
  UseGuards,
  type MessageEvent,
} from '@nestjs/common';
import { SimpleRateLimitGuard } from '../../../common/simple-rate-limit.guard.js';
import { Observable } from 'rxjs';
import {
  CreateConversationUseCase,
  DeleteConversationUseCase,
  GetConversationUseCase,
  ListConversationsUseCase,
  StreamChatMessageUseCase,
} from '../../application/use-cases/chat.use-cases.js';
import {
  CREATE_CONVERSATION_USE_CASE,
  DELETE_CONVERSATION_USE_CASE,
  GET_CONVERSATION_USE_CASE,
  LIST_CONVERSATIONS_USE_CASE,
  STREAM_CHAT_MESSAGE_USE_CASE,
} from '../../application/tokens.js';
import type { ChatStreamEvent } from '../../domain/chat.js';
import {
  presentConversation,
  presentConversationDetail,
  presentConversationSummary,
} from './presenters/chat.presenter.js';
import {
  chatUuidSchema,
  createConversationSchema,
  sendMessageSchema,
  type CreateConversationInput,
  type SendMessageInput,
} from './schemas/chat.schema.js';

function toObservable(
  stream: AsyncIterable<ChatStreamEvent>,
): Observable<MessageEvent> {
  return new Observable<MessageEvent>((subscriber) => {
    const iterator = stream[Symbol.asyncIterator]();
    let cancelled = false;

    void (async () => {
      try {
        while (!cancelled) {
          const next = await iterator.next();

          if (next.done) break;

          if (!cancelled) {
            subscriber.next({
              type: next.value.type,
              data: next.value.data,
            });
          }
        }

        if (!cancelled) subscriber.complete();
      } catch (error) {
        if (!cancelled) subscriber.error(error);
      }
    })();

    return () => {
      cancelled = true;
      void iterator.return?.();
    };
  });
}

@Controller('agents/:agentId/conversations')
export class ConversationsController {
  constructor(
    @Inject(LIST_CONVERSATIONS_USE_CASE)
    private readonly listConversations: ListConversationsUseCase,
    @Inject(CREATE_CONVERSATION_USE_CASE)
    private readonly createConversation: CreateConversationUseCase,
    @Inject(GET_CONVERSATION_USE_CASE)
    private readonly getConversation: GetConversationUseCase,
    @Inject(DELETE_CONVERSATION_USE_CASE)
    private readonly deleteConversation: DeleteConversationUseCase,
    @Inject(STREAM_CHAT_MESSAGE_USE_CASE)
    private readonly streamMessage: StreamChatMessageUseCase,
  ) {}

  @Get()
  async list(@Param('agentId', { schema: chatUuidSchema }) agentId: string) {
    const conversations = await this.listConversations.execute(agentId);

    return { data: conversations.map(presentConversationSummary) };
  }

  @Post()
  async create(
    @Param('agentId', { schema: chatUuidSchema }) agentId: string,
    @Body({ schema: createConversationSchema })
    input: CreateConversationInput,
  ) {
    const conversation = await this.createConversation.execute(
      agentId,
      input.title,
    );

    return presentConversation(conversation);
  }

  @Get(':conversationId')
  async get(
    @Param('agentId', { schema: chatUuidSchema }) agentId: string,
    @Param('conversationId', { schema: chatUuidSchema })
    conversationId: string,
  ) {
    const conversation = await this.getConversation.execute(
      agentId,
      conversationId,
    );

    return presentConversationDetail(conversation);
  }

  @Delete(':conversationId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('agentId', { schema: chatUuidSchema }) agentId: string,
    @Param('conversationId', { schema: chatUuidSchema })
    conversationId: string,
  ) {
    await this.deleteConversation.execute(agentId, conversationId);
  }

  @Sse(':conversationId/messages', { method: RequestMethod.POST })
  @UseGuards(new SimpleRateLimitGuard(30, 60_000))
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-cache, no-transform')
  @Header('Connection', 'keep-alive')
  @Header('X-Accel-Buffering', 'no')
  async stream(
    @Param('agentId', { schema: chatUuidSchema }) agentId: string,
    @Param('conversationId', { schema: chatUuidSchema })
    conversationId: string,
    @Body({ schema: sendMessageSchema }) input: SendMessageInput,
    @SseSignal() signal: AbortSignal,
  ): Promise<Observable<MessageEvent>> {
    const stream = await this.streamMessage.execute({
      agentId,
      conversationId,
      content: input.content,
      signal,
    });

    return toObservable(stream);
  }
}
