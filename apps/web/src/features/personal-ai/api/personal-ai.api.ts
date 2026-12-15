import {
  apiErrorFromResponse,
  apiRequest,
  ApiError,
  resolveApiUrl,
} from "@/lib/api-client";

export interface PersonalConversation {
  id: string;
  title: string | null;
  createdAt: string;
  updatedAt: string;
  lastMessage?: string | null;
}

export interface PersonalMessage {
  id: string;
  role: "USER" | "ASSISTANT";
  content: string;
  status: "COMPLETE" | "FAILED";
  createdAt: string;
}

export type PersonalStreamEvent =
  | {
      type: "start";
      data: {
        conversationId: string;
        userMessageId: string;
        assistantMessageId: string;
        model: string;
      };
    }
  | { type: "delta"; data: { content: string } }
  | {
      type: "done";
      data: {
        assistantMessageId: string;
        content: string;
        model: string;
        createdAt: string;
      };
    }
  | { type: "error"; data: { code: string; message: string } };

export function listPersonalConversations() {
  return apiRequest<{ data: PersonalConversation[] }>(
    "/personal-ai/conversations",
  );
}

export function createPersonalConversation(title?: string) {
  return apiRequest<PersonalConversation>("/personal-ai/conversations", {
    method: "POST",
    body: { title: title ?? null },
  });
}

export function getPersonalMessages(conversationId: string) {
  return apiRequest<{
    id: string;
    title: string | null;
    messages: PersonalMessage[];
  }>(
    `/personal-ai/conversations/${encodeURIComponent(conversationId)}/messages`,
  );
}

function parseEventBlock(block: string): PersonalStreamEvent | null {
  let eventName = "message";
  const dataLines: string[] = [];
  for (const line of block.split(/\r?\n/)) {
    if (!line || line.startsWith(":")) continue;
    if (line.startsWith("event:")) {
      eventName = line.slice(6).trim();
      continue;
    }
    if (line.startsWith("data:")) dataLines.push(line.slice(5).trimStart());
  }
  if (dataLines.length === 0) return null;
  try {
    const data = JSON.parse(dataLines.join("\n"));
    if (
      eventName === "start" ||
      eventName === "delta" ||
      eventName === "done" ||
      eventName === "error"
    ) {
      return { type: eventName, data } as PersonalStreamEvent;
    }
  } catch {
    return null;
  }
  return null;
}

export async function streamPersonalMessage(
  conversationId: string,
  content: string,
  opts: { signal?: AbortSignal; onEvent: (e: PersonalStreamEvent) => void },
) {
  const response = await fetch(
    resolveApiUrl(
      `/personal-ai/conversations/${encodeURIComponent(conversationId)}/messages`,
    ),
    {
      method: "POST",
      headers: {
        accept: "text/event-stream",
        "content-type": "application/json",
      },
      body: JSON.stringify({ content }),
      signal: opts.signal,
      credentials: "include",
    },
  );
  if (!response.ok) throw await apiErrorFromResponse(response);
  if (!response.body) throw new ApiError(502, "Stream indisponível.");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value ?? new Uint8Array(), { stream: !done });
    let boundary = buffer.match(/\r?\n\r?\n/);
    while (boundary) {
      const index = boundary.index ?? 0;
      const block = buffer.slice(0, index);
      buffer = buffer.slice(index + boundary[0].length);
      const event = parseEventBlock(block);
      if (event) opts.onEvent(event);
      boundary = buffer.match(/\r?\n\r?\n/);
    }
    if (done) break;
  }
}

export async function sendPersonalAudioMessage(
  conversationId: string,
  file: Blob,
) {
  const form = new FormData();
  form.append("file", file, "recording.webm");
  const res = await fetch(
    resolveApiUrl(
      `/personal-ai/conversations/${encodeURIComponent(conversationId)}/messages/audio`,
    ),
    {
      method: "POST",
      body: form,
      credentials: "include",
    },
  );
  if (!res.ok) throw await apiErrorFromResponse(res);
  return res.json() as Promise<{
    transcription: { text: string };
    assistantText: string;
    audio: { mimeType: string; base64: string };
  }>;
}

export async function transcribePersonalAudio(file: Blob) {
  const form = new FormData();
  form.append("file", file, "recording.webm");
  const res = await fetch(resolveApiUrl(`/personal-ai/audio/transcriptions`), {
    method: "POST",
    body: form,
    credentials: "include",
  });
  if (!res.ok) throw await apiErrorFromResponse(res);
  return res.json() as Promise<{ text: string }>;
}
