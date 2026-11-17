import type {
  ChatMessageRecord,
  ConversationRecord,
  ConversationSummaryRecord,
  ConversationWithMessages,
} from '../../../domain/chat.js';

export function presentConversation(conversation: ConversationRecord) {
  return {
    id: conversation.id,
    agentId: conversation.agentId,
    title: conversation.title,
    createdAt: conversation.createdAt.toISOString(),
    updatedAt: conversation.updatedAt.toISOString(),
  };
}

export function presentConversationSummary(
  conversation: ConversationSummaryRecord,
) {
  return {
    ...presentConversation(conversation),
    lastMessagePreview: conversation.lastMessagePreview,
    messageCount: conversation.messageCount,
  };
}

export function presentMessage(message: ChatMessageRecord) {
  return {
    id: message.id,
    conversationId: message.conversationId,
    role: message.role,
    content: message.content,
    status: message.status,
    errorMessage: message.errorMessage,
    model: message.model,
    createdAt: message.createdAt.toISOString(),
    updatedAt: message.updatedAt.toISOString(),
  };
}

export function presentConversationDetail(
  conversation: ConversationWithMessages,
) {
  return {
    ...presentConversation(conversation),
    messages: conversation.messages.map(presentMessage),
  };
}
