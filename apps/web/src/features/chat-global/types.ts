export type GlobalChatRole = "USER" | "ASSISTANT";
export type GlobalChatStatus = "STREAMING" | "COMPLETE" | "FAILED";

export interface GlobalChatMessage {
  id: string;
  role: GlobalChatRole;
  content: string;
  agentId?: string;
  agentName?: string;
  status: GlobalChatStatus;
  errorMessage?: string;
}

export interface CurrentGlobalAgent {
  id: string;
  name: string;
}

export const MAX_MESSAGE_LENGTH = 20_000;
export const ROUTE_HISTORY_LIMIT = 8;
export const ROUTE_HISTORY_CONTENT_LIMIT = 1_500;
