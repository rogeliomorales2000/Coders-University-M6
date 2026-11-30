import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { getAgent } from "../api/agents.api";
import { getMockAgent } from "@/mocks/seed";
import { renderWithRouter } from "@/test/utils";
import { AgentConfigForm } from "./agent-config-form";

const triageId = "0a000000-0000-4000-8000-000000000001";

function renderConfigForm() {
  const agent = getMockAgent(triageId);
  if (!agent) throw new Error("Agente do seed não encontrado.");

  return renderWithRouter(<AgentConfigForm agent={agent} />, {
    route: `/agents/${triageId}/configs/new`,
    routes: [
      {
        path: "/agents/:id/configs/new",
        element: <AgentConfigForm agent={agent} />,
      },
      { path: "/agents/:id", element: <div>Detalhe configurado</div> },
    ],
  });
}

describe("AgentConfigForm", () => {
  it("pré-preenche a partir da configuração ativa", () => {
    renderConfigForm();

    expect(
      screen.getByText(/A versão v3 permanece no histórico/),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Modelo")).toHaveTextContent("gpt-4o");
    expect(screen.getByLabelText("Expressão cron")).toHaveValue("0 9 * * 1-5");
    expect(screen.getByLabelText("Temperatura")).toHaveValue("0,2");
    expect(screen.getByLabelText("Máximo de tokens")).toHaveValue("2400");
    expect(
      screen.getByRole("button", { name: "Criar versão 4" }),
    ).toBeInTheDocument();
  });

  it("valida expressão cron obrigatória no gatilho CRON", async () => {
    const user = userEvent.setup();
    renderConfigForm();

    await user.clear(screen.getByLabelText("Expressão cron"));
    await user.click(screen.getByRole("button", { name: "Criar versão 4" }));

    expect(
      await screen.findByText("Informe a expressão cron."),
    ).toBeInTheDocument();
  });

  it("limpa a expressão ao trocar para manual", async () => {
    const user = userEvent.setup();
    renderConfigForm();

    await user.click(screen.getByRole("radio", { name: "Manual" }));

    expect(screen.queryByLabelText("Expressão cron")).not.toBeInTheDocument();
  });

  it("cria uma nova versão ativa e navega para o detalhe", async () => {
    const user = userEvent.setup();
    renderConfigForm();

    await user.click(screen.getByLabelText("Modelo"));
    await user.click(await screen.findByRole("option", { name: "llama3.1" }));
    await user.click(screen.getByRole("button", { name: "Criar versão 4" }));

    expect(await screen.findByText("Detalhe configurado")).toBeInTheDocument();

    await waitFor(async () => {
      const agent = await getAgent(triageId);
      expect(agent.activeConfig?.version).toBe(4);
      expect(agent.activeConfig?.model).toBe("llama3.1");
    });
  });

  it("persiste a exigência de aprovação na nova versão", async () => {
    const user = userEvent.setup();
    renderConfigForm();

    const approvalSwitch = screen.getByRole("switch", {
      name: "Exigir aprovação antes de executar ações",
    });
    expect(approvalSwitch).not.toBeChecked();

    await user.click(approvalSwitch);
    expect(approvalSwitch).toBeChecked();

    await user.click(screen.getByRole("button", { name: "Criar versão 4" }));

    expect(await screen.findByText("Detalhe configurado")).toBeInTheDocument();

    await waitFor(async () => {
      const agent = await getAgent(triageId);
      expect(agent.activeConfig?.version).toBe(4);
      expect(agent.activeConfig?.requireApproval).toBe(true);
    });
  });
});
