import { describe, expect, it } from "vitest";
import {
  createMcpServer,
  deleteMcpServer,
  listMcpServers,
  testMcpServer,
  updateMcpServer,
} from "./mcp.api";

const GITHUB_ID = "0b000000-0000-4000-8000-000000000001";

describe("mcp.api", () => {
  it("lista servidores sem credenciais", async () => {
    const result = await listMcpServers();

    expect(result.data.length).toBeGreaterThan(0);
    for (const server of result.data) {
      expect(server).not.toHaveProperty("credentials");
      expect(typeof server.hasCredentials).toBe("boolean");
    }
  });

  it("cria, atualiza, testa e exclui um servidor", async () => {
    const created = await createMcpServer({
      name: "Linear",
      description: null,
      transport: "STREAMABLE_HTTP",
      url: "https://mcp.linear.example.com/mcp",
      credentials: { authorizationToken: "secret" },
    });

    expect(created.name).toBe("Linear");
    expect(created.hasCredentials).toBe(true);
    expect(created).not.toHaveProperty("credentials");

    const updated = await updateMcpServer(created.id, {
      description: "Gestão de tarefas",
      credentials: "****",
    });
    expect(updated.description).toBe("Gestão de tarefas");
    expect(updated.hasCredentials).toBe(true);

    const tested = await testMcpServer(created.id);
    expect(tested.serverId).toBe(created.id);
    expect(tested.tools.length).toBeGreaterThan(0);

    await deleteMcpServer(created.id);
    await expect(testMcpServer(created.id)).rejects.toMatchObject({
      status: 404,
    });
  });

  it("rejeita nome duplicado", async () => {
    await expect(
      createMcpServer({
        name: "GitHub",
        description: null,
        transport: "SSE",
        url: "https://mcp.example.com/sse",
        credentials: null,
      }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("respeita AbortSignal", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(listMcpServers(controller.signal)).rejects.toBeDefined();
  });

  it("consulta um servidor do seed", async () => {
    await expect(listMcpServers()).resolves.toMatchObject({
      data: expect.arrayContaining([
        expect.objectContaining({ id: GITHUB_ID, name: "GitHub" }),
      ]),
    });
  });
});
