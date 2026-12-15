import { apiRequest } from "@/lib/api-client";

export type RouteSelectedBy =
  "LLM" | "SINGLE_ELIGIBLE" | "CURRENT_AGENT" | "FALLBACK";

export interface ChatRouteHistoryMessage {
  role: "USER" | "ASSISTANT";
  content: string;
}

export interface ChatRouteInput {
  prompt: string;
  currentAgentId?: string;
  history?: ChatRouteHistoryMessage[];
}

export interface ChatRouteResponse {
  agentId: string;
  agentName: string;
  reason: string;
  selectedBy: RouteSelectedBy;
}

export function routeChatPrompt(
  input: ChatRouteInput,
): Promise<ChatRouteResponse> {
  return apiRequest<ChatRouteResponse>("/chat/route", {
    method: "POST",
    body: input,
  });
}
