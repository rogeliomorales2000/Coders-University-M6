import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AgentDetailPage } from "./agent-detail-page";
import { renderWithRouter } from "@/test/utils";

const triageId = "0a000000-0000-4000-8000-000000000001";

function renderDetail(route = `/agents/${triageId}`) {
  return renderWithRouter(<div />, {
    route,
    routes: [
      { path: "/agents/:id", element: <AgentDetailPage /> },
      { path: "/agents", element: <div>Lista de agentes</div> },
      { path: "/agents/:id/edit", element: <div>Editar agente</div> },
      { path: "/agents/:id/configs/new", element: <div>Nova versão</div> },
    ],
  });
}

describe("AgentDetailPage", () => {
  it("abre a visão geral e exibe a configuração ativa", async () => {
    renderDetail();

    expect(
      await screen.findByRole("heading", { name: "Triagem de suporte" }),
    ).toBeInTheDocument();
    expect(screen.getByText("v3")).toBeInTheDocument();
    expect(screen.getAllByText("0 9 * * 1-5").length).toBeGreaterThan(0);
    expect(screen.getByText("America/Sao_Paulo")).toBeInTheDocument();
    expect(screen.getByText("gpt-4o")).toBeInTheDocument();
  });

  it("respeita deep-link da aba de histórico e permite ativar outra versão", async () => {
    const user = userEvent.setup();
    renderDetail(`/agents/${triageId}?tab=historico`);

    expect(await screen.findByText("Versão 3")).toBeInTheDocument();
    expect(screen.getByText("Versão 2")).toBeInTheDocument();
    expect(screen.getByText("Versão 1")).toBeInTheDocument();
    expect(screen.getByText("Ativa")).toBeInTheDocument();

    const activateButtons = screen.getAllByRole("button", { name: "Ativar" });
    expect(activateButtons).toHaveLength(2);

    await user.click(activateButtons[0]!);

    expect(
      await screen.findByRole("heading", { name: "Ativar a versão 2?" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Ativar versão 2" }));

    await waitFor(() => {
      expect(
        screen.queryByRole("heading", { name: "Ativar a versão 2?" }),
      ).not.toBeInTheDocument();
    });

    await waitFor(() => {
      expect(screen.getAllByRole("button", { name: "Ativar" })).toHaveLength(2);
    });
  });

  it("copia as instruções e mostra feedback", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    renderDetail(`/agents/${triageId}?tab=instrucoes`);

    await user.click(
      await screen.findByRole("button", { name: "Copiar instruções" }),
    );

    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining("agente de triagem de suporte"),
    );
    expect(await screen.findByText("Copiado")).toBeInTheDocument();
  });

  it("exibe a página de não encontrado para agente inexistente", async () => {
    renderDetail("/agents/inexistente");

    expect(
      await screen.findByRole("heading", { name: "Agente não encontrado" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Voltar para agentes" }),
    ).toHaveAttribute("href", "/agents");
  });
});
