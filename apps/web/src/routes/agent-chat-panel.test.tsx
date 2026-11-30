import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { createAgent } from "@/features/agents/api/agents.api";
import { AgentChatPanel } from "@/features/chat/components/agent-chat-panel";
import { renderWithRouter } from "@/test/utils";
import { AgentDetailPage } from "./agent-detail-page";

const triageId = "0a000000-0000-4000-8000-000000000001";
const auditorId = "0a000000-0000-4000-8000-000000000003";

function renderChat(agentId = triageId, search = "?tab=chat") {
  return renderWithRouter(<div />, {
    route: `/agents/${agentId}${search}`,
    routes: [
      { path: "/agents/:id", element: <AgentDetailPage /> },
      { path: "/agents", element: <div>Lista de agentes</div> },
      { path: "/agents/:id/edit", element: <div>Editar agente</div> },
      { path: "/agents/:id/configs/new", element: <div>Nova versão</div> },
    ],
  });
}

describe("AgentChatPanel", () => {
  it("abre a conversa selecionada e renderiza Markdown", async () => {
    renderChat();

    expect(
      await screen.findByRole("heading", { name: "Triagem de suporte" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Triagem do chamado #4821" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Prioridade sugerida")).toBeInTheDocument();
    expect(screen.getByText("Alta", { exact: false })).toBeInTheDocument();
    expect(
      screen.getByText(/Próximo passo: solicitar o horário exato/),
    ).toBeInTheDocument();
  });

  it("envia uma mensagem e mantém a resposta no histórico", async () => {
    const user = userEvent.setup();
    renderChat();

    await screen.findByRole("heading", {
      name: "Triagem do chamado #4821",
    });

    const composer = screen.getByLabelText("Mensagem para o agente");
    await user.type(composer, "Qual é o SLA?");
    await user.click(screen.getByRole("button", { name: "Enviar" }));

    const log = screen.getByRole("log", { name: "Histórico da conversa" });
    expect(
      await within(log).findByText(/Recebi sua mensagem:/, undefined, {
        timeout: 4000,
      }),
    ).toBeInTheDocument();
    expect(within(log).getAllByText("Qual é o SLA?").length).toBeGreaterThan(0);
    expect(
      within(log).getByText(/O modo mock mantém o histórico/),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.queryByText("Gerando")).not.toBeInTheDocument();
    });
  });

  it("cria uma nova conversa e usa a primeira mensagem como título", async () => {
    const user = userEvent.setup();
    renderChat();

    await screen.findByRole("heading", { name: "Triagem do chamado #4821" });
    await user.click(screen.getByRole("button", { name: "Nova" }));

    expect(
      await screen.findByRole("heading", { name: "Nova conversa" }),
    ).toBeInTheDocument();

    const composer = screen.getByLabelText("Mensagem para o agente");
    await user.type(composer, "Plano de ação");
    await user.click(screen.getByRole("button", { name: "Enviar" }));

    expect(
      await screen.findByRole("heading", { name: "Plano de ação" }),
    ).toBeInTheDocument();
  });

  it("cria automaticamente uma conversa ao abrir o chat com start=1", async () => {
    renderChat(triageId, "?tab=chat&start=1");

    expect(
      await screen.findByRole("heading", { name: "Nova conversa" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Triagem do chamado #4821" }),
    ).not.toBeInTheDocument();
  });

  it("exclui uma conversa e limpa a seleção", async () => {
    const user = userEvent.setup();
    renderChat();

    const deleteButton = await screen.findByRole("button", {
      name: "Excluir conversa Triagem do chamado #4821",
    });
    await user.click(deleteButton);
    await user.click(await screen.findByRole("button", { name: "Excluir" }));

    expect(
      await screen.findByText("Nenhuma conversa ainda."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Chat do agente" }),
    ).toBeInTheDocument();
  });

  it("bloqueia o composer para agente pausado", async () => {
    renderChat(auditorId);

    expect(
      await screen.findByRole("heading", { name: "Auditor de contratos" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Este agente está pausado. Reative-o para conversar."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Mensagem para o agente")).toBeDisabled();
  });

  it("pede uma configuração ativa quando o agente não tem versão ativa", async () => {
    const created = await createAgent({
      name: "Agente sem config",
      description: null,
      instructions: "Responda de forma objetiva.",
    });
    const agent = { ...created, activeConfig: null };

    renderWithRouter(<AgentChatPanel agent={agent} />, {
      route: `/agents/${agent.id}?tab=chat`,
    });

    expect(
      await screen.findByText(
        "Este agente não possui configuração ativa. Crie uma versão para conversar.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Mensagem para o agente")).toBeDisabled();
    expect(
      screen.getAllByRole("link", { name: /Criar configuração/ }).length,
    ).toBeGreaterThan(0);
  });
});
