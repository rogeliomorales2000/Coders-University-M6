import { describe, expect, it } from "vitest";
import { routeChatPrompt } from "./chat-route.api";

const triageId = "0a000000-0000-4000-8000-000000000001";
const salesId = "0a000000-0000-4000-8000-000000000004";

describe("chat-route.api", () => {
  it("roteia o prompt para o especialista correspondente", async () => {
    const result = await routeChatPrompt({
      prompt: "Preciso de ajuda com um chamado urgente",
      history: [{ role: "USER", content: "Contexto anterior" }],
    });

    expect(result).toMatchObject({
      agentId: triageId,
      agentName: "Triagem de suporte",
      selectedBy: "LLM",
    });
    expect(result.reason).toBeTruthy();
  });

  it("mantém o agente atual quando o prompt não pede outro especialista", async () => {
    const result = await routeChatPrompt({
      prompt: "Continue a análise anterior",
      currentAgentId: salesId,
    });

    expect(result).toMatchObject({
      agentId: salesId,
      agentName: "Copiloto de vendas",
      selectedBy: "CURRENT_AGENT",
    });
  });

  it("faz fallback estável quando não há agente atual nem palavra-chave", async () => {
    const result = await routeChatPrompt({ prompt: "Olá" });

    expect(result.agentName).toBe("Analista de feedback");
    expect(result.selectedBy).toBe("FALLBACK");
  });

  it("rejeita prompt vazio", async () => {
    await expect(routeChatPrompt({ prompt: "   " })).rejects.toMatchObject({
      status: 400,
    });
  });
});
