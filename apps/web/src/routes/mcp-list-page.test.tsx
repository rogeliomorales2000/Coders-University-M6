import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { renderWithRouter } from "@/test/utils";
import { McpListPage } from "./mcp-list-page";

function renderPage() {
  return renderWithRouter(<McpListPage />, {
    route: "/mcp",
    routes: [{ path: "/mcp", element: <McpListPage /> }],
  });
}

describe("McpListPage", () => {
  it("lista servidores e suas credenciais mascaradas", async () => {
    renderPage();

    expect(
      await screen.findByRole("heading", { name: "Servidores MCP" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("GitHub")).toBeInTheDocument();
    expect(screen.getByText("Notion")).toBeInTheDocument();
    expect(screen.getAllByText("Cadastradas").length).toBeGreaterThan(0);
    expect(screen.getByText("Nenhuma")).toBeInTheDocument();
  });

  it("abre o formulário e cadastra um servidor", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(
      await screen.findByRole("button", { name: "Novo servidor" }),
    );
    await user.type(await screen.findByLabelText("Nome"), "Linear");
    await user.type(
      screen.getByLabelText("URL"),
      "https://mcp.linear.example.com/mcp",
    );
    await user.click(
      screen.getByRole("button", { name: "Cadastrar servidor" }),
    );

    await waitFor(() => {
      expect(screen.getByText("Linear")).toBeInTheDocument();
    });
  });

  it("testa a conexão e mostra as ferramentas", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(
      await screen.findByRole("button", { name: "Ações de GitHub" }),
    );
    await user.click(
      await screen.findByRole("menuitem", { name: "Testar conexão" }),
    );
    await user.click(
      await screen.findByRole("button", { name: "Testar conexão" }),
    );

    expect(await screen.findByText("list_issues")).toBeInTheDocument();
    expect(screen.getByText("get_pull_request")).toBeInTheDocument();
  });

  it("mostra erro quando a API falha", async () => {
    const { http, HttpResponse } = await import("msw");
    const { server } = await import("@/mocks/server");

    server.use(
      http.get("*/api/mcp-servers", () =>
        HttpResponse.json(
          { statusCode: 500, message: ["Falha simulada."], error: "Error" },
          { status: 500 },
        ),
      ),
    );

    renderPage();

    expect(
      await screen.findByText("Não foi possível carregar os servidores."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Tentar novamente" }),
    ).toBeInTheDocument();
  });
});
