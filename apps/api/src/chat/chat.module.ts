import { Module } from '@nestjs/common';
import { AgentsModule } from '../agents/agents.module.js';
import {
  AGENT_REPOSITORY,
  type AgentRepository,
} from '../agents/domain/agent.repository.js';
import { resolveDefaultModel } from '../config/model-defaults.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import type { ChatModelPort } from './domain/chat.js';
import type { ConversationRepository } from './domain/conversation.repository.js';
import {
  CreateConversationUseCase,
  DeleteConversationUseCase,
  GetConversationUseCase,
  ListConversationsUseCase,
  StreamChatMessageUseCase,
} from './application/use-cases/chat.use-cases.js';
import { ConversationStreamRegistry } from './application/conversation-stream.registry.js';
import {
  CHAT_MODEL_FALLBACK,
  CREATE_CONVERSATION_USE_CASE,
  DELETE_CONVERSATION_USE_CASE,
  GET_CONVERSATION_USE_CASE,
  LIST_CONVERSATIONS_USE_CASE,
  STREAM_CHAT_MESSAGE_USE_CASE,
} from './application/tokens.js';
import { CHAT_MODEL_PORT } from './domain/chat.js';
import { CONVERSATION_REPOSITORY } from './domain/conversation.repository.js';
import { LangChainOllamaChatModel } from './infrastructure/langchain-ollama-chat.model.js';
import { PrismaConversationRepository } from './infrastructure/prisma-conversation.repository.js';
import { ConversationsController } from './interface/http/conversations.controller.js';

@Module({
  imports: [PrismaModule, AgentsModule],
  controllers: [ConversationsController],
  providers: [
    ConversationStreamRegistry,
    {
      provide: CONVERSATION_REPOSITORY,
      useClass: PrismaConversationRepository,
    },
    { provide: CHAT_MODEL_PORT, useClass: LangChainOllamaChatModel },
    {
      provide: CHAT_MODEL_FALLBACK,
      useFactory: resolveDefaultModel,
    },
    {
      provide: LIST_CONVERSATIONS_USE_CASE,
      useFactory: (
        agents: AgentRepository,
        conversations: ConversationRepository,
      ) => new ListConversationsUseCase(agents, conversations),
      inject: [AGENT_REPOSITORY, CONVERSATION_REPOSITORY],
    },
    {
      provide: CREATE_CONVERSATION_USE_CASE,
      useFactory: (
        agents: AgentRepository,
        conversations: ConversationRepository,
      ) => new CreateConversationUseCase(agents, conversations),
      inject: [AGENT_REPOSITORY, CONVERSATION_REPOSITORY],
    },
    {
      provide: GET_CONVERSATION_USE_CASE,
      useFactory: (
        agents: AgentRepository,
        conversations: ConversationRepository,
      ) => new GetConversationUseCase(agents, conversations),
      inject: [AGENT_REPOSITORY, CONVERSATION_REPOSITORY],
    },
    {
      provide: DELETE_CONVERSATION_USE_CASE,
      useFactory: (
        agents: AgentRepository,
        conversations: ConversationRepository,
      ) => new DeleteConversationUseCase(agents, conversations),
      inject: [AGENT_REPOSITORY, CONVERSATION_REPOSITORY],
    },
    {
      provide: STREAM_CHAT_MESSAGE_USE_CASE,
      useFactory: (
        agents: AgentRepository,
        conversations: ConversationRepository,
        chatModel: ChatModelPort,
        registry: ConversationStreamRegistry,
        fallbackModel: string,
      ) =>
        new StreamChatMessageUseCase(
          agents,
          conversations,
          chatModel,
          registry,
          fallbackModel,
        ),
      inject: [
        AGENT_REPOSITORY,
        CONVERSATION_REPOSITORY,
        CHAT_MODEL_PORT,
        ConversationStreamRegistry,
        CHAT_MODEL_FALLBACK,
      ],
    },
  ],
})
export class ChatModule {}
