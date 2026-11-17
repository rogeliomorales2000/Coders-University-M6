import {
  apiErrorFromResponse,
  apiRequest,
  ApiError,
  resolveApiUrl,
} from "@/lib/api-client";
import type {
  ChatStreamEvent,
  Conversation,
  ConversationDetail,
  ConversationListResponse,
} from "./types";

function conversationsPath(agentId: string, conversationId?: string) {
  const base = `/agents/${encodeURIComponent(agentId)}/conversations`;
  return conversationId
    ? `${base}/${encodeURIComponent(conversationId)}`
    : base;
}

export function listConversations(
  agentId: string,
  signal?: AbortSignal,
): Promise<ConversationListResponse> {
  return apiRequest<ConversationListResponse>(conversationsPath(agentId), {
    signal,
  });
}

export function createConversation(
  agentId: string,
  title?: string | null,
): Promise<Conversation> {
  return apiRequest<Conversation>(conversationsPath(agentId), {
    method: "POST",
    body: { title: title?.trim() || null },
  });
}

export function getConversation(
  agentId: string,
  conversationId: string,
  signal?: AbortSignal,
): Promise<ConversationDetail> {
  return apiRequest<ConversationDetail>(
    conversationsPath(agentId, conversationId),
    { signal },
  );
}

export function deleteConversation(
  agentId: string,
  conversationId: string,
): Promise<void> {
  return apiRequest<void>(conversationsPath(agentId, conversationId), {
    method: "DELETE",
  });
}

interface StreamMessageOptions {
  signal?: AbortSignal;
  onEvent: (event: ChatStreamEvent) => void;
}

function parseEventBlock(block: string): ChatStreamEvent | null {
  let eventName = "message";
  const dataLines: string[] = [];

  for (const line of block.split(/\r?\n/)) {
    if (!line || line.startsWith(":")) continue;

    if (line.startsWith("event:")) {
      eventName = line.slice("event:".length).trim();
      continue;
    }

    if (line.startsWith("data:")) {
      dataLines.push(line.slice("data:".length).trimStart());
    }
  }

  if (dataLines.length === 0) return null;

  let data: unknown;
  try {
    data = JSON.parse(dataLines.join("\n"));
  } catch {
    return null;
  }

  if (
    eventName !== "start" &&
    eventName !== "delta" &&
    eventName !== "done" &&
    eventName !== "error"
  ) {
    return null;
  }

  return { type: eventName, data } as ChatStreamEvent;
}

export async function streamAgentMessage(
  agentId: string,
  conversationId: string,
  content: string,
  { signal, onEvent }: StreamMessageOptions,
): Promise<void> {
  const response = await fetch(
    resolveApiUrl(`${conversationsPath(agentId, conversationId)}/messages`),
    {
      method: "POST",
      headers: {
        accept: "text/event-stream",
        "content-type": "application/json",
      },
      body: JSON.stringify({ content }),
      signal,
    },
  );

  if (!response.ok) {
    throw await apiErrorFromResponse(response);
  }

  if (!response.body) {
    throw new ApiError(502, "O servidor não iniciou o stream da resposta.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  function consumeBuffer(final = false) {
    while (true) {
      const boundary = buffer.match(/\r?\n\r?\n/);

      if (!boundary) break;

      const index = boundary.index ?? 0;
      const block = buffer.slice(0, index);
      buffer = buffer.slice(index + boundary[0].length);

      const event = parseEventBlock(block);
      if (event) onEvent(event);
    }

    if (final && buffer.trim()) {
      const event = parseEventBlock(buffer);
      if (event) onEvent(event);
      buffer = "";
    }
  }

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      consumeBuffer();
    }

    buffer += decoder.decode();
    consumeBuffer(true);
  } finally {
    reader.releaseLock();
  }
}
