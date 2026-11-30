import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api-client";
import {
  activateAgentConfig,
  createAgent,
  createAgentConfig,
  deleteAgent,
  getAgent,
  listAgentConfigs,
  listAgents,
  updateAgent,
} from "./agents.api";

const triageId = "0a000000-0000-4000-8000-000000000001";

describe("agents.api", () => {
  it("lista agentes com paginação e envelope meta", async () => {
    const result = await listAgents({ page: 1, pageSize: 3 });

    expect(result.data).toHaveLength(3);
    expect(result.meta).toEqual({
      page: 1,
      pageSize: 3,
      total: 10,
      totalPages: 4,
    });
    expect(result.data[0]?.name).toBe("Triagem de suporte");
  });

  it("envia filtros de busca, status e gatilho", async () => {
    const inactive = await listAgents({ status: "INACTIVE", pageSize: 20 });
    expect(inactive.data.every((agent) => agent.status === "INACTIVE")).toBe(
      true,
    );

    const cron = await listAgents({ triggerType: "CRON", pageSize: 20 });
    expect(
      cron.data.every((agent) => agent.activeConfig?.triggerType === "CRON"),
    ).toBe(true);

    const search = await listAgents({ q: "contratos", pageSize: 20 });
    expect(search.data.map((agent) => agent.name)).toContain(
      "Auditor de contratos",
    );
  });

  it("busca o detalhe e trata 404", async () => {
    const agent = await getAgent(triageId);
    expect(agent.name).toBe("Triagem de suporte");
    expect(agent.instructions.length).toBeGreaterThan(100);
    expect(agent.activeConfig?.version).toBe(3);

    await expect(getAgent("nao-existe")).rejects.toMatchObject({
      status: 404,
    });
  });

  it("cria agente sem configuração explícita e persiste manual/UTC v1", async () => {
    const created = await createAgent({
      name: "Agente de teste unitário",
      description: null,
      instructions: "Responda apenas o necessário.",
    });

    expect(created.name).toBe("Agente de teste unitário");
    expect(created.activeConfig).toMatchObject({
      version: 1,
      isActive: true,
      triggerType: "MANUAL",
      timezone: "UTC",
      cronExpression: null,
    });

    const fetched = await getAgent(created.id);
    expect(fetched.name).toBe(created.name);
  });

  it("cria agente com configuração no mesmo POST", async () => {
    const created = await createAgent({
      name: "Agente cron de teste",
      description: "Teste",
      instructions: "Executar rotina.",
      config: {
        triggerType: "CRON",
        cronExpression: "0 9 * * 1-5",
        timezone: "America/Sao_Paulo",
        model: "gpt-4o-mini",
        temperature: 0.2,
        maxTokens: 1200,
        requireApproval: false,
        settings: { topP: 0.9 },
      },
    });

    expect(created.activeConfig).toMatchObject({
      triggerType: "CRON",
      cronExpression: "0 9 * * 1-5",
      timezone: "America/Sao_Paulo",
      temperature: 0.2,
    });
  });

  it("rejeita nome duplicado com 409", async () => {
    await expect(
      createAgent({
        name: "Triagem de suporte",
        description: null,
        instructions: "Duplicado.",
      }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("edita apenas os campos enviados sem criar configuração", async () => {
    const before = await getAgent(triageId);

    const updated = await updateAgent(triageId, {
      name: "Triagem de suporte renomeada",
    });

    expect(updated.name).toBe("Triagem de suporte renomeada");
    expect(updated.activeConfig?.version).toBe(before.activeConfig?.version);
    expect(updated.description).toBe(before.description);
  });

  it("cria nova versão ativando-a e desativando a anterior", async () => {
    const before = await getAgent(triageId);
    const previousVersion = before.activeConfig?.version ?? 0;

    const config = await createAgentConfig(triageId, {
      triggerType: "MANUAL",
      cronExpression: null,
      timezone: "UTC",
      model: "gpt-4o",
      temperature: 0.1,
      maxTokens: 1000,
      requireApproval: false,
      settings: null,
    });

    expect(config.version).toBe(previousVersion + 1);
    expect(config.isActive).toBe(true);

    const after = await getAgent(triageId);
    expect(after.activeConfig?.id).toBe(config.id);
  });

  it("lista versões e reativa uma versão anterior", async () => {
    const history = await listAgentConfigs(triageId, {
      page: 1,
      pageSize: 20,
    });

    expect(history.data.map((config) => config.version)).toEqual([3, 2, 1]);
    expect(history.data[0]?.isActive).toBe(true);

    const target = history.data[2];
    expect(target).toBeDefined();

    const activated = await activateAgentConfig(triageId, target!.id);
    expect(activated.isActive).toBe(true);

    const after = await getAgent(triageId);
    expect(after.activeConfig?.version).toBe(1);
  });

  it("exclui com 204 e remove o agente", async () => {
    await expect(deleteAgent(triageId)).resolves.toBeUndefined();
    await expect(getAgent(triageId)).rejects.toBeInstanceOf(ApiError);

    const list = await listAgents({ q: "Triagem", pageSize: 20 });
    expect(list.data).toHaveLength(0);
  });

  it("envia AbortSignal ao fetch", async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(
      listAgents({ pageSize: 20 }, controller.signal),
    ).rejects.toBeTruthy();
  });
});
