import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { listMockAgents } from "@/mocks/seed";
import { listMockConversations } from "@/mocks/chat-store";
import { server } from "@/mocks/server";
import { ChatGlobalPage } from "@/features/chat-global/ui/chat-global-page";
import { renderWithRouter } from "@/test/utils";

function agentNamed(name: string) {
  const agent = listMockAgents({ page: 1, pageSize: 100 }).data.find(
    (candidate) => candidate.name === name,
  );
  if (!agent) throw new Error(`Agente de mock ausente: ${name}`);
  return agent;
}

function routeResponse(agent: { id: string; name: string }) {
  return {
    agentId: agent.id,
    agentName: agent.name,
    reason: "Selecionado no teste.",
    selectedBy: "LLM",
  };
}

async function waitForIdle() {
  await waitFor(() => {
    expect(
      screen.queryByRole("button", { name: "Parar geração" }),
    ).not.toBeInTheDocument();
  });
}

function renderPage() {
  return renderWithRouter(<ChatGlobalPage />, {
    route: "/chat",
    routes: [
      { path: "/chat", element: <ChatGlobalPage /> },
      { path: "/agents", element: <div>Tela de agentes</div> },
    ],
  });
}

describe("ChatGlobalPage", () => {
  it("mostra o estado inicial e o link de volta para agentes", () => {
    renderPage();

    expect(
      screen.getByRole("heading", { name: /um canal/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Voltar para agentes" }),
    ).toHaveAttribute("href", "/agents");
    expect(
      screen.getByLabelText("Mensagem para o chat global"),
    ).toBeInTheDocument();
  });

  it("preenche o composer ao escolher uma sugestão", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(
      screen.getByRole("button", {
        name: /classifique este chamado por urgência/i,
      }),
    );

    expect(screen.getByLabelText("Mensagem para o chat global")).toHaveValue(
      "Classifique este chamado por urgência e time responsável.",
    );
  });

  it("roteia, envia e exibe a resposta com o nome do agente", async () => {
    const user = userEvent.setup();
    renderPage();

    const composer = screen.getByLabelText("Mensagem para o chat global");
    await user.type(composer, "Preciso de ajuda com um chamado urgente");
    await user.click(screen.getByRole("button", { name: "Enviar mensagem" }));

    expect(await screen.findByText("Triagem de suporte")).toBeInTheDocument();
    expect(await screen.findByText(/Recebi sua mensagem:/)).toBeInTheDocument();
    expect(
      screen.getByRole("log", { name: "Histórico do chat global" }),
    ).toBeInTheDocument();
    await waitForIdle();
  });

  it("envia com Enter e mantém Shift+Enter como quebra de linha", async () => {
    const user = userEvent.setup();
    renderPage();

    const composer = screen.getByLabelText("Mensagem para o chat global");
    await user.type(composer, "primeira linha{Shift>}{Enter}{/Shift}segunda");
    expect(composer).toHaveValue("primeira linha\nsegunda");

    await user.clear(composer);
    await user.type(composer, "mensagem enviada com Enter{Enter}");

    expect(await screen.findByText(/Recebi sua mensagem:/)).toBeInTheDocument();
    expect(composer).toHaveValue("");
  });

  it("inicia uma nova conversa e limpa o histórico em memória", async () => {
    const user = userEvent.setup();
    renderPage();

    const composer = screen.getByLabelText("Mensagem para o chat global");
    await user.type(composer, "Preciso de ajuda com um chamado");
    await user.click(screen.getByRole("button", { name: "Enviar mensagem" }));
    await screen.findByText(/Recebi sua mensagem:/);
    await waitForIdle();

    await user.click(screen.getByRole("button", { name: "Nova conversa" }));

    expect(
      screen.getByRole("heading", { name: /um canal/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("log", { name: "Histórico do chat global" }),
    ).not.toBeInTheDocument();
    expect(composer).toHaveValue("");
  });

  it("mostra aviso com link quando não há agente elegível", async () => {
    const user = userEvent.setup();
    server.use(
      http.post("*/api/chat/route", () =>
        HttpResponse.json(
          {
            statusCode: 404,
            message: "Nenhum agente disponível para atendimento no momento.",
          },
          { status: 404 },
        ),
      ),
    );
    renderPage();

    const composer = screen.getByLabelText("Mensagem para o chat global");
    await user.type(composer, "Olá");
    await user.click(screen.getByRole("button", { name: "Enviar mensagem" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/nenhum agente disponível/i);
    expect(
      within(alert).getByRole("link", { name: "Ir para agentes" }),
    ).toHaveAttribute("href", "/agents");
  });

  it("permite parar a geração e preserva o conteúdo parcial", async () => {
    const user = userEvent.setup();
    const encoder = new TextEncoder();
    server.use(
      http.post(
        "*/api/agents/:agentId/conversations/:conversationId/messages",
        ({ request }) => {
          const stream = new ReadableStream<Uint8Array>({
            start(controller) {
              const send = (event: string, data: unknown) => {
                controller.enqueue(
                  encoder.encode(
                    `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`,
                  ),
                );
              };

              send("start", {});
              send("delta", { content: "Resposta parcial" });

              request.signal.addEventListener("abort", () => {
                try {
                  controller.error(new DOMException("Aborted", "AbortError"));
                } catch {
                  // O stream já pode ter sido encerrado.
                }
              });
            },
          });

          return new HttpResponse(stream, {
            headers: { "content-type": "text/event-stream" },
          });
        },
      ),
    );

    renderPage();
    const composer = screen.getByLabelText("Mensagem para o chat global");
    await user.type(composer, "Preciso de ajuda com um chamado");
    await user.click(screen.getByRole("button", { name: "Enviar mensagem" }));

    expect(await screen.findByText("Resposta parcial")).toBeInTheDocument();
    await user.click(
      await screen.findByRole("button", { name: "Parar geração" }),
    );

    expect(
      await screen.findByText(/conteúdo parcial foi preservado/i),
    ).toBeInTheDocument();
  });

  it("cria conversas separadas ao trocar de agente e reutiliza a do agente atual", async () => {
    const user = userEvent.setup();
    const triage = agentNamed("Triagem de suporte");
    const sales = agentNamed("Copiloto de vendas");
    const triageBefore = listMockConversations(triage.id).length;
    const salesBefore = listMockConversations(sales.id).length;

    server.use(
      http.post("*/api/chat/route", async ({ request }) => {
        const body = (await request.json()) as { prompt: string };
        const agent = /vendas/i.test(body.prompt) ? sales : triage;
        return HttpResponse.json(routeResponse(agent));
      }),
    );

    renderPage();
    const composer = screen.getByLabelText("Mensagem para o chat global");

    await user.type(composer, "Quero falar sobre vendas");
    await user.click(screen.getByRole("button", { name: "Enviar mensagem" }));
    await screen.findByText("Copiloto de vendas");
    await screen.findByText(/Recebi sua mensagem:/);
    await waitForIdle();

    await user.type(composer, "Agora preciso de triagem");
    await user.click(screen.getByRole("button", { name: "Enviar mensagem" }));
    await screen.findByText("Triagem de suporte");
    await waitForIdle();
    expect(listMockConversations(sales.id).length).toBe(salesBefore + 1);
    expect(listMockConversations(triage.id).length).toBe(triageBefore + 1);

    await user.type(composer, "Voltando ao assunto de vendas");
    await user.click(screen.getByRole("button", { name: "Enviar mensagem" }));
    await waitFor(() => {
      expect(listMockConversations(sales.id).length).toBe(salesBefore + 1);
    });
  });
});
