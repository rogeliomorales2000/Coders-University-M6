import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AgentForm } from "./agent-form";
import { renderWithRouter } from "@/test/utils";

function renderForm() {
  const onSuccess = vi.fn();
  const result = renderWithRouter(
    <AgentForm mode="create" onSuccess={onSuccess} />,
    {
      route: "/agents/new",
      routes: [
        {
          path: "/agents/new",
          element: <AgentForm mode="create" onSuccess={onSuccess} />,
        },
      ],
    },
  );

  return { ...result, onSuccess };
}

describe("AgentForm (criação)", () => {
  it("valida campos obrigatórios antes de enviar", async () => {
    const user = userEvent.setup();
    const { onSuccess } = renderForm();

    await user.click(screen.getByRole("button", { name: "Criar agente" }));

    expect(
      await screen.findByText("Informe o nome do agente."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Informe as instruções do agente."),
    ).toBeInTheDocument();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("cria um agente sem configuração explícita", async () => {
    const user = userEvent.setup();
    const { onSuccess } = renderForm();

    await user.type(screen.getByLabelText("Nome"), "Agente de formulário");
    await user.type(
      screen.getByLabelText("Instruções"),
      "Responda com clareza e objetividade.",
    );
    await user.click(screen.getByRole("button", { name: "Criar agente" }));

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));

    const created = onSuccess.mock.calls[0]?.[0];
    expect(created.name).toBe("Agente de formulário");
    expect(created.activeConfig).toMatchObject({
      version: 1,
      triggerType: "MANUAL",
      timezone: "UTC",
    });
  });

  it("mapeia conflito de nome para o campo", async () => {
    const user = userEvent.setup();
    const { onSuccess } = renderForm();

    await user.type(screen.getByLabelText("Nome"), "Triagem de suporte");
    await user.type(
      screen.getByLabelText("Instruções"),
      "Tentar criar um nome já existente.",
    );
    await user.click(screen.getByRole("button", { name: "Criar agente" }));

    expect(
      await screen.findByText("Já existe um agente com esse nome."),
    ).toBeInTheDocument();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("envia configuração inicial preenchida no mesmo POST", async () => {
    const user = userEvent.setup();
    const { onSuccess } = renderForm();

    await user.type(screen.getByLabelText("Nome"), "Agente com cron");
    await user.type(
      screen.getByLabelText("Instruções"),
      "Executar a rotina diária.",
    );

    expect(screen.getByRole("switch", { name: "Incluir" })).toBeChecked();
    await user.click(screen.getByRole("radio", { name: "Cron" }));
    await user.type(screen.getByLabelText("Expressão cron"), "0 9 * * 1-5");
    const modelInput = screen.getByLabelText("Modelo");
    await user.clear(modelInput);
    await user.type(modelInput, "gpt-4o-mini");
    await user.type(screen.getByLabelText("Temperatura"), "0,2");
    await user.type(screen.getByLabelText("Máximo de tokens"), "1200");

    await user.click(screen.getByRole("button", { name: "Criar agente" }));

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));

    const created = onSuccess.mock.calls[0]?.[0];
    expect(created.activeConfig).toMatchObject({
      triggerType: "CRON",
      cronExpression: "0 9 * * 1-5",
      model: "gpt-4o-mini",
      temperature: 0.2,
      maxTokens: 1200,
    });
  });
});
