import type {
  ChatMessageRecord,
  ConversationRecord,
  ConversationSummaryRecord,
  ConversationWithMessages,
  CreateAssistantMessageData,
} from './chat.js';

export const CONVERSATION_REPOSITORY = Symbol('CONVERSATION_REPOSITORY');

export interface ConversationRepository {
  create(agentId: string, title: string | null): Promise<ConversationRecord>;
  listByAgent(agentId: string): Promise<ConversationSummaryRecord[]>;
  findById(
    agentId: string,
    conversationId: string,
  ): Promise<ConversationWithMessages | null>;
  delete(agentId: string, conversationId: string): Promise<boolean>;
  appendUserMessage(
    conversationId: string,
    content: string,
    autoTitle: string | null,
  ): Promise<ChatMessageRecord>;
  createAssistantMessage(
    input: CreateAssistantMessageData,
  ): Promise<ChatMessageRecord>;
}
