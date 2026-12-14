import { ArrowLeft, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { listAgents } from "@/features/agents/api/agents.api";
import type { AgentSummary } from "@/features/agents/api/types";
import {
  createConversation,
  streamAgentMessage,
} from "@/features/chat/api/chat.api";
import { isApiError } from "@/lib/api-client";
import {
  routeChatPrompt,
  type ChatRouteHistoryMessage,
} from "../api/chat-route.api";
import {
  MAX_MESSAGE_LENGTH,
  ROUTE_HISTORY_CONTENT_LIMIT,
  ROUTE_HISTORY_LIMIT,
  type CurrentGlobalAgent,
  type GlobalChatMessage,
} from "../types";
import { ChatComposer, type ManualAgentOption } from "./chat-composer";
import { ChatThread } from "./chat-thread";

interface PageError {
  message: string;
  noAgents: boolean;
}

function errorMessage(error: unknown) {
  if (isApiError(error)) {
    return error.details[0] ?? error.message;
  }

  return "Não foi possível concluir a solicitação. Tente novamente.";
}

function buildHistory(thread: GlobalChatMessage[]): ChatRouteHistoryMessage[] {
  return thread
    .filter((message) => message.content.trim().length > 0)
    .slice(-ROUTE_HISTORY_LIMIT)
    .map((message) => ({
      role: message.role,
      content: message.content.slice(0, ROUTE_HISTORY_CONTENT_LIMIT),
    }));
}

export function ChatGlobalPage() {
  const navigate = useNavigate();
  const [thread, setThread] = useState<GlobalChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [currentAgent, setCurrentAgent] = useState<CurrentGlobalAgent | null>(
    null,
  );
  const [preferredAgent, setPreferredAgent] =
    useState<CurrentGlobalAgent | null>(null);
  const [availableAgents, setAvailableAgents] = useState<ManualAgentOption[]>(
    [],
  );
  const [isRouting, setIsRouting] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<PageError | null>(null);

  const conversationIds = useRef(new Map<string, string>());
  const abortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);
  const threadRef = useRef(thread);

  const isBusy = isRouting || isStreaming;

  useEffect(() => {
    threadRef.current = thread;
  }, [thread]);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadAgents() {
      try {
        const result = await listAgents({ status: "ACTIVE", pageSize: 100 });
        if (cancelled) return;
        setAvailableAgents(
          result.data.map((agent: AgentSummary) => ({
            id: agent.id,
            name: agent.name,
            description: agent.description,
          })),
        );
      } catch {
        // Picker is optional; chat can still work without the preloaded list.
      }
    }

    void loadAgents();
    return () => {
      cancelled = true;
    };
  }, []);

  function startNewConversation() {
    if (isBusy) return;

    abortRef.current?.abort();
    conversationIds.current.clear();
    setThread([]);
    setCurrentAgent(null);
    setPreferredAgent(null);
    setDraft("");
    setError(null);
  }

  function stopGeneration() {
    abortRef.current?.abort();
  }

  async function sendMessage(rawContent?: string) {
    const content = (rawContent ?? draft).trim();

    if (
      !content ||
      content.length > MAX_MESSAGE_LENGTH ||
      isBusy ||
      !mountedRef.current
    ) {
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;

    const userMessage: GlobalChatMessage = {
      id: crypto.randomUUID(),
      role: "USER",
      content,
      status: "COMPLETE",
    };
    const history = buildHistory(threadRef.current);

    setThread((previous) => [...previous, userMessage]);
    setDraft("");
    setError(null);
    setIsRouting(true);

    try {
      const route = await routeChatPrompt({
        prompt: content,
        currentAgentId: (preferredAgent ?? currentAgent)?.id,
        history,
      });
      const selectedAgent = { id: route.agentId, name: route.agentName };

      if (controller.signal.aborted || !mountedRef.current) return;

      setCurrentAgent(selectedAgent);

      let conversationId = conversationIds.current.get(selectedAgent.id);

      if (!conversationId) {
        const conversation = await createConversation(selectedAgent.id);
        conversationId = conversation.id;
        conversationIds.current.set(selectedAgent.id, conversationId);
      }

      if (controller.signal.aborted || !mountedRef.current) return;

      const assistantId = crypto.randomUUID();

      setThread((previous) => [
        ...previous,
        {
          id: assistantId,
          role: "ASSISTANT",
          content: "",
          agentId: selectedAgent.id,
          agentName: selectedAgent.name,
          status: "STREAMING",
        },
      ]);
      setIsRouting(false);
      setIsStreaming(true);

      await streamAgentMessage(selectedAgent.id, conversationId, content, {
        signal: controller.signal,
        onEvent: (event) => {
          if (!mountedRef.current) return;

          if (event.type === "delta") {
            setThread((previous) =>
              previous.map((message) =>
                message.id === assistantId
                  ? {
                      ...message,
                      content: message.content + event.data.content,
                    }
                  : message,
              ),
            );
            return;
          }

          if (event.type === "done") {
            setThread((previous) =>
              previous.map((message) =>
                message.id === assistantId
                  ? {
                      ...message,
                      content: event.data.content,
                      status: "COMPLETE",
                      errorMessage: undefined,
                    }
                  : message,
              ),
            );
            return;
          }

          if (event.type === "error") {
            setThread((previous) =>
              previous.map((message) =>
                message.id === assistantId
                  ? {
                      ...message,
                      status: "FAILED",
                      errorMessage: event.data.message,
                    }
                  : message,
              ),
            );
          }
        },
      });

      setThread((previous) =>
        previous.map((message) =>
          message.id === assistantId && message.status === "STREAMING"
            ? {
                ...message,
                status: "FAILED",
                errorMessage: "A resposta foi encerrada antes do fim.",
              }
            : message,
        ),
      );
    } catch (caught) {
      if (!mountedRef.current) return;

      if (controller.signal.aborted) {
        setThread((previous) =>
          previous.map((message) =>
            message.status === "STREAMING"
              ? {
                  ...message,
                  status: "FAILED",
                  errorMessage: "Geração interrompida.",
                }
              : message,
          ),
        );
        setError({
          message: "Geração interrompida. O conteúdo parcial foi preservado.",
          noAgents: false,
        });
      } else {
        setError({
          message: errorMessage(caught),
          noAgents: isApiError(caught) && caught.status === 404,
        });
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      if (mountedRef.current) {
        setIsRouting(false);
        setIsStreaming(false);
      }
    }
  }

  function retryLastMessage() {
    if (isBusy) return;
    const lastUserMessage = [...threadRef.current]
      .reverse()
      .find((message) => message.role === "USER");
    if (!lastUserMessage) return;
    void sendMessage(lastUserMessage.content);
  }

  async function copyAgentSlug() {
    const value = (preferredAgent ?? currentAgent)?.id ?? "/chat";
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Clipboard may be unavailable; keep command non-fatal.
    }
  }

  const commandHandlers = {
    "go-agents": () => undefined,
    "go-model": () => navigate("/agents"),
    "retry-last": retryLastMessage,
    "copy-slug": () => void copyAgentSlug(),
  };

  return (
    <div className="relative min-h-dvh overflow-x-hidden bg-background">
      <div
        aria-hidden="true"
        className="surface-grid pointer-events-none fixed inset-x-0 top-0 h-[380px] opacity-[0.16] [mask-image:linear-gradient(to_bottom,black,transparent)]"
      />

      <Link
        to="/agents"
        aria-label="Voltar para agentes"
        className="absolute top-3 left-3 z-40 inline-flex h-9 items-center gap-2 rounded-full border border-border bg-background/80 px-3 text-[12px] font-medium text-muted-foreground shadow-sm backdrop-blur-md transition-colors hover:border-primary/35 hover:text-foreground sm:top-5 sm:left-5"
      >
        <ArrowLeft className="size-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Agentes</span>
      </Link>

      <main className="relative">
        <ChatThread
          messages={thread}
          isRouting={isRouting}
          isStreaming={isStreaming}
          onSelectSuggestion={setDraft}
        />
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 bg-background/92 backdrop-blur-xl">
        {error ? (
          <div className="mx-auto w-full max-w-3xl px-3 pb-2 sm:px-6">
            <div
              role="alert"
              className="flex flex-col gap-2 rounded-xl border border-destructive/35 bg-destructive/8 px-3.5 py-2.5 text-[12px] leading-snug text-destructive sm:flex-row sm:items-center sm:justify-between"
            >
              <span className="flex items-start gap-2">
                <TriangleAlert
                  className="mt-0.5 size-3.5 shrink-0"
                  aria-hidden="true"
                />
                {error.message}
              </span>
              {error.noAgents ? (
                <Link
                  to="/agents"
                  className="shrink-0 font-medium underline underline-offset-2 hover:text-foreground"
                >
                  Ir para agentes
                </Link>
              ) : null}
            </div>
          </div>
        ) : null}

        <ChatComposer
          value={draft}
          onChange={setDraft}
          onSubmit={() => void sendMessage()}
          onStop={stopGeneration}
          onNewConversation={startNewConversation}
          isRouting={isRouting}
          isStreaming={isStreaming}
          commandHandlers={commandHandlers}
          availableAgents={availableAgents}
          onSelectPreferredAgent={(agent) => {
            setPreferredAgent({ id: agent.id, name: agent.name });
            setCurrentAgent({ id: agent.id, name: agent.name });
          }}
          preferredAgentName={preferredAgent?.name ?? null}
          onClearPreferredAgent={() => setPreferredAgent(null)}
        />
      </div>
    </div>
  );
}
