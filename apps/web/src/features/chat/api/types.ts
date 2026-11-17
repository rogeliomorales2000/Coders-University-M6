export type ChatMessageRole = "USER" | "ASSISTANT";
export type ChatMessageStatus = "COMPLETE" | "FAILED";

export interface Conversation {
  id: string;
  agentId: string;
  title: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationSummary extends Conversation {
  lastMessagePreview: string | null;
  messageCount: number;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  role: ChatMessageRole;
  content: string;
  status: ChatMessageStatus;
  errorMessage: string | null;
  model: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationDetail extends Conversation {
  messages: ChatMessage[];
}

export interface ConversationListResponse {
  data: ConversationSummary[];
}

export interface ChatStreamStart {
  conversationId: string;
  userMessageId: string;
  assistantMessageId: string;
  model: string;
}

export interface ChatStreamDelta {
  content: string;
}

export interface ChatStreamDone {
  assistantMessageId: string;
  content: string;
  model: string;
  createdAt: string;
}

export interface ChatStreamError {
  code: string;
  message: string;
}

export type ChatStreamEvent =
  | { type: "start"; data: ChatStreamStart }
  | { type: "delta"; data: ChatStreamDelta }
  | { type: "done"; data: ChatStreamDone }
  | { type: "error"; data: ChatStreamError };
