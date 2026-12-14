import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { ChatComposer } from "./chat-composer";

function ComposerHarness({
  initialValue = "",
  isRouting = false,
  isStreaming = false,
  onSubmit = vi.fn(),
  onStop = vi.fn(),
  onNewConversation = vi.fn(),
}: {
  initialValue?: string;
  isRouting?: boolean;
  isStreaming?: boolean;
  onSubmit?: () => void;
  onStop?: () => void;
  onNewConversation?: () => void;
}) {
  const [value, setValue] = useState(initialValue);

  return (
    <ChatComposer
      value={value}
      onChange={setValue}
      onSubmit={onSubmit}
      onStop={onStop}
      onNewConversation={onNewConversation}
      isRouting={isRouting}
      isStreaming={isStreaming}
    />
  );
}

function getTextarea() {
  return screen.getByLabelText("Mensagem para o chat global");
}

describe("ChatComposer slash commands", () => {
  it("abre o popup ao digitar / no início", async () => {
    const user = userEvent.setup();
    render(<ComposerHarness />);

    await user.type(getTextarea(), "/");

    expect(
      screen.getByRole("listbox", { name: "Comandos disponíveis" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /\/nova/i })).toBeInTheDocument();
    expect(screen.getByText("Iniciar uma nova conversa")).toBeInTheDocument();
  });

  it("filtra comandos por prefixo case-insensitive", async () => {
    const user = userEvent.setup();
    render(<ComposerHarness />);

    await user.type(getTextarea(), "/NO");

    expect(screen.getByRole("option", { name: /\/nova/i })).toBeInTheDocument();
  });

  it("não mostra popup quando não há correspondência", async () => {
    const user = userEvent.setup();
    render(<ComposerHarness />);

    await user.type(getTextarea(), "/xyz");

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("não abre popup quando / não está no início do texto", async () => {
    const user = userEvent.setup();
    render(<ComposerHarness />);

    await user.type(getTextarea(), "oi /nova");

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("navega com setas e faz wrap-around", async () => {
    const user = userEvent.setup();
    render(<ComposerHarness />);

    await user.type(getTextarea(), "/");

    const nova = screen.getByRole("option", { name: /\/nova/i });
    const clear = screen.getByRole("option", { name: /\/clear/i });
    expect(nova).toHaveAttribute("aria-selected", "true");

    await user.keyboard("{ArrowDown}");
    expect(clear).toHaveAttribute("aria-selected", "true");
    expect(nova).toHaveAttribute("aria-selected", "false");

    await user.keyboard("{ArrowUp}");
    expect(nova).toHaveAttribute("aria-selected", "true");

    // wrap-around para cima a partir do primeiro
    await user.keyboard("{ArrowUp}");
    expect(screen.getByRole("option", { name: /\/slug/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("seleciona com Enter, executa /nova e limpa o input sem enviar mensagem", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const onNewConversation = vi.fn();
    render(
      <ComposerHarness
        onSubmit={onSubmit}
        onNewConversation={onNewConversation}
      />,
    );

    const textarea = getTextarea();
    await user.type(textarea, "/nova");
    await user.keyboard("{Enter}");

    expect(onNewConversation).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(textarea).toHaveValue("");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("seleciona com Tab", async () => {
    const user = userEvent.setup();
    const onNewConversation = vi.fn();
    render(<ComposerHarness onNewConversation={onNewConversation} />);

    await user.type(getTextarea(), "/");
    await user.keyboard("{Tab}");

    expect(onNewConversation).toHaveBeenCalledTimes(1);
    expect(getTextarea()).toHaveValue("");
  });

  it("seleciona com clique", async () => {
    const user = userEvent.setup();
    const onNewConversation = vi.fn();
    render(<ComposerHarness onNewConversation={onNewConversation} />);

    await user.type(getTextarea(), "/");
    await user.click(screen.getByRole("option", { name: /\/nova/i }));

    expect(onNewConversation).toHaveBeenCalledTimes(1);
    expect(getTextarea()).toHaveValue("");
  });

  it("fecha com Esc e preserva o texto", async () => {
    const user = userEvent.setup();
    render(<ComposerHarness />);

    const textarea = getTextarea();
    await user.type(textarea, "/no");
    expect(screen.getByRole("listbox")).toBeInTheDocument();

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(textarea).toHaveValue("/no");
  });

  it("não executa comando bloqueado quando ocupado e não envia mensagem", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const onNewConversation = vi.fn();
    render(
      <ComposerHarness
        isStreaming
        onSubmit={onSubmit}
        onNewConversation={onNewConversation}
      />,
    );

    const textarea = getTextarea();
    await user.type(textarea, "/nova");
    expect(screen.getByRole("listbox")).toBeInTheDocument();

    await user.keyboard("{Enter}");

    expect(onNewConversation).not.toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(textarea).toHaveValue("/nova");
  });

  it("envia mensagem com Enter quando o popup não está aberto", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<ComposerHarness onSubmit={onSubmit} />);

    const textarea = getTextarea();
    await user.type(textarea, "Olá mundo");
    await user.keyboard("{Enter}");

    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("limpa o input com /clear", async () => {
    const user = userEvent.setup();
    render(<ComposerHarness />);

    const textarea = getTextarea();
    await user.type(textarea, "/clear");
    await user.keyboard("{Enter}");

    expect(textarea).toHaveValue("");
  });

  it("abre o picker de agentes ao selecionar /agentes e permite escolher um agente preferido", async () => {
    const user = userEvent.setup();
    const onSelectPreferredAgent = vi.fn();
    function Harness() {
      const [value, setValue] = useState("");
      return (
        <ChatComposer
          value={value}
          onChange={setValue}
          onSubmit={vi.fn()}
          onStop={vi.fn()}
          onNewConversation={vi.fn()}
          isRouting={false}
          isStreaming={false}
          availableAgents={[
            { id: "a1", name: "Suporte", description: "Ajuda clientes" },
            { id: "a2", name: "Vendas", description: "Ajuda vendas" },
          ]}
          onSelectPreferredAgent={onSelectPreferredAgent}
        />
      );
    }

    render(<Harness />);
    const textarea = getTextarea();
    await user.type(textarea, "/agentes");

    expect(
      screen.getByRole("listbox", { name: "Agentes disponíveis" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: /Suporte/i }),
    ).toBeInTheDocument();

    await user.type(textarea, " ven");
    expect(screen.getByRole("option", { name: /Vendas/i })).toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: /Suporte/i }),
    ).not.toBeInTheDocument();

    await user.keyboard("{Enter}");

    expect(onSelectPreferredAgent).toHaveBeenCalledWith({
      id: "a2",
      name: "Vendas",
      description: "Ajuda vendas",
    });
    expect(textarea).toHaveValue("");
  });
});
