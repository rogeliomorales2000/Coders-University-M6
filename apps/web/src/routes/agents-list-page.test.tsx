import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AgentsListPage } from "./agents-list-page";
import { renderWithRouter } from "@/test/utils";

function renderList(route = "/agents") {
  return renderWithRouter(<div />, {
    route,
    routes: [
      { path: "/agents", element: <AgentsListPage /> },
      { path: "/agents/:id", element: <div>Detalhe do agente</div> },
    ],
  });
}

describe("AgentsListPage", () => {
  it("renderiza os agentes do seed e a contagem total", async () => {
    renderList();

    expect(await screen.findByText("10 agentes no total")).toBeInTheDocument();
    expect(
      (await screen.findAllByText("Triagem de suporte")).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText("Auditor de contratos").length).toBeGreaterThan(
      0,
    );
    expect(
      screen.getAllByText((_, element) =>
        element?.tagName === "P"
          ? element.textContent?.replace(/\s+/g, "") === "1–10de10"
          : false,
      ).length,
    ).toBeGreaterThan(0);
  });

  it("aplica filtro de status vindo da URL", async () => {
    renderList("/agents?status=INACTIVE");

    expect(await screen.findByText("3 agentes no total")).toBeInTheDocument();
    expect(screen.getAllByText("Auditor de contratos").length).toBeGreaterThan(
      0,
    );
    expect(screen.queryByText("Triagem de suporte")).not.toBeInTheDocument();
  });

  it("mostra o vazio de busca com ação para limpar filtros", async () => {
    renderList("/agents?q=nao-existe");

    expect(
      await screen.findByText("Nenhum agente encontrado"),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: "Limpar filtros" }).length,
    ).toBeGreaterThan(0);
  });

  it("mostra erro de leitura com ação de tentar novamente", async () => {
    const { server } = await import("@/mocks/server");
    const { http, HttpResponse } = await import("msw");

    server.use(
      http.get("*/api/agents", () =>
        HttpResponse.json(
          { statusCode: 500, message: ["Falha simulada."], error: "Error" },
          { status: 500 },
        ),
      ),
    );

    renderList();

    expect(
      await screen.findByText("Não foi possível carregar os agentes"),
    ).toBeInTheDocument();
    expect(screen.getByText("Falha simulada.")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Tentar novamente" }),
    ).toBeInTheDocument();
  });
});
