import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api-client";
import {
  createConversation,
  deleteConversation,
  getConversation,
  listConversations,
  streamAgentMessage,
} from "./chat.api";
import type { ChatStreamEvent } from "./types";

const triageId = "0a000000-0000-4000-8000-000000000001";
const triageConversationId = "0b000000-0000-4000-8000-000000000001";

describe("chat.api", () => {
  it("lista, cria, busca e exclui conversas", async () => {
    const list = await listConversations(triageId);
    expect(list.data).toHaveLength(1);
    expect(list.data[0]?.id).toBe(triageConversationId);
    expect(list.data[0]?.messageCount).toBe(4);

    const created = await createConversation(triageId, "Conversa de teste");
    expect(created.title).toBe("Conversa de teste");

    const detail = await getConversation(triageId, created.id);
    expect(detail.messages).toEqual([]);

    await deleteConversation(triageId, created.id);
    await expect(getConversation(triageId, created.id)).rejects.toMatchObject({
      status: 404,
    });
  });

  it("faz streaming e persiste a resposta completa", async () => {
    const events: ChatStreamEvent[] = [];

    await streamAgentMessage(
      triageId,
      triageConversationId,
      "Qual é o próximo passo?",
      { onEvent: (event) => events.push(event) },
    );

    expect(events[0]?.type).toBe("start");
    expect(events.at(-1)?.type).toBe("done");

    const text = events
      .filter((event) => event.type === "delta")
      .map((event) => event.data.content)
      .join("");

    expect(text).toContain("Recebi sua mensagem:");
    expect(text).toContain("Resposta simulada");

    const detail = await getConversation(triageId, triageConversationId);
    expect(detail.messages).toHaveLength(6);
    expect(detail.messages.at(-1)?.role).toBe("ASSISTANT");
    expect(detail.messages.at(-1)?.content).toBe(text);
  });

  it("valida o conteúdo antes de abrir o stream", async () => {
    await expect(
      streamAgentMessage(triageId, triageConversationId, "   ", {
        onEvent: () => undefined,
      }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("propaga erros HTTP antes do stream", async () => {
    await expect(
      streamAgentMessage(
        triageId,
        "0b000000-0000-4000-8000-999999999999",
        "Oi",
        {
          onEvent: () => undefined,
        },
      ),
    ).rejects.toBeInstanceOf(ApiError);
  });
});
