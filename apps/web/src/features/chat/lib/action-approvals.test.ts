import { describe, expect, it } from "vitest";
import {
  describeActionApproval,
  summarizeActionResult,
} from "./action-approvals";

describe("action approvals helpers", () => {
  it("descreve chamada MCP com servidor e argumentos", () => {
    const description = describeActionApproval({
      type: "MCP_TOOL_CALL",
      payload: {
        serverId: "server-1",
        toolName: "search_docs",
        args: { query: "turborepo" },
      },
    });

    expect(description.label).toBe("MCP · search_docs");
    expect(description.detail).toContain("server-1");
    expect(description.detail).toContain("turborepo");
  });

  it("descreve busca web", () => {
    const description = describeActionApproval({
      type: "INTERNAL_TOOL",
      payload: { tool: "web_search_google", query: "prisma migrate" },
    });

    expect(description.label).toBe("Busca web");
    expect(description.detail).toBe("prisma migrate");
  });

  it("descreve delegação com agente de destino", () => {
    const description = describeActionApproval({
      type: "AGENT_DELEGATION",
      payload: { targetAgentId: "agent-2", message: "Analise o incidente" },
    });

    expect(description.label).toBe("Delegação para outro agente");
    expect(description.detail).toContain("agent-2");
    expect(description.detail).toContain("Analise o incidente");
  });

  it("resume resultados textuais e nulos", () => {
    expect(summarizeActionResult(null)).toBe("Sem resultado.");
    expect(summarizeActionResult("concluído")).toBe("concluído");
    expect(summarizeActionResult({ ok: true })).toContain('"ok": true');
  });
});
