import {
  MessageSquare,
  MessagesSquare,
  Plus,
  RefreshCw,
  Send,
  Square,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import type { AgentDetail } from "@/features/agents/api/types";
import { apiErrorMessage } from "@/features/agents/lib/error-mapping";
import { isApiError } from "@/lib/api-client";
import { formatDateTime, formatRelativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { streamAgentMessage } from "../api/chat.api";
import {
  chatKeys,
  useConversation,
  useConversations,
  useCreateConversation,
  useDeleteConversation,
} from "../api/chat.queries";
import type {
  ChatMessage,
  ChatStreamEvent,
  ConversationSummary,
} from "../api/types";
import { MarkdownContent } from "./markdown-content";

const MAX_CONTENT_LENGTH = 20_000;

interface StreamState {
  conversationId: string;
  userContent: string;
  assistantContent: string;
  model: string | null;
  errorMessage: string | null;
  assistantMessageId: string | null;
  startedAt: string;
}

interface AgentChatPanelProps {
  agent: AgentDetail;
}

function canUseChat(agent: AgentDetail) {
  return agent.status === "ACTIVE" && Boolean(agent.activeConfig);
}

function conversationTitle(conversation: { title: string | null }) {
  return conversation.title?.trim() || "Nova conversa";
}

function MessageBubble({
  role,
  content,
  createdAt,
  status,
  errorMessage,
  model,
  streaming,
}: {
  role: "USER" | "ASSISTANT";
  content: string;
  createdAt?: string;
  status?: "COMPLETE" | "FAILED";
  errorMessage?: string | null;
  model?: string | null;
  streaming?: boolean;
}) {
  const isUser = role === "USER";
  const isFailed = status === "FAILED";

  return (
    <article
      className={cn(
        "flex w-full flex-col gap-1.5",
        isUser ? "items-end" : "items-start",
      )}
    >
      <div className="flex items-center gap-2 px-0.5">
        <span className="technical-label">{isUser ? "Você" : "Agente"}</span>
        {createdAt ? (
          <time
            dateTime={createdAt}
            title={formatDateTime(createdAt)}
            className="text-[10px] text-muted-foreground/80"
          >
            {formatRelativeTime(createdAt)}
          </time>
        ) : null}
        {model ? (
          <span className="font-mono text-[10px] text-muted-foreground/70">
            {model}
          </span>
        ) : null}
      </div>

      <div
        className={cn(
          "max-w-[min(46rem,92%)] rounded-lg border px-3.5 py-2.5 text-[13px] leading-relaxed shadow-sm",
          isUser
            ? "border-primary/30 bg-primary/10 text-foreground"
            : "border-border bg-background/55",
          isFailed && "border-destructive/40 bg-destructive/5",
        )}
      >
        {isUser ? (
          <p className="whitespace-pre-wrap break-words">{content}</p>
        ) : content ? (
          <MarkdownContent content={content} />
        ) : streaming ? (
          <p className="flex items-center gap-2 text-muted-foreground">
            <Spinner className="size-3.5" />
            Gerando resposta...
          </p>
        ) : (
          <p className="text-muted-foreground">Sem conteúdo.</p>
        )}

        {streaming && content ? (
          <span
            className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse rounded-sm bg-primary align-middle"
            aria-hidden="true"
          />
        ) : null}

        {isFailed ? (
          <p className="mt-2 flex items-start gap-1.5 border-t border-destructive/20 pt-2 text-[11px] text-destructive">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
            <span>{errorMessage ?? "A resposta foi interrompida."}</span>
          </p>
        ) : null}
      </div>
    </article>
  );
}

function PersistedMessage({ message }: { message: ChatMessage }) {
  return (
    <MessageBubble
      role={message.role}
      content={message.content}
      createdAt={message.createdAt}
      status={message.status}
      errorMessage={message.errorMessage}
      model={message.model}
    />
  );
}

function ConversationList({
  conversations,
  selectedId,
  loading,
  error,
  disabled,
  onSelect,
  onDelete,
  onRetry,
}: {
  conversations: ConversationSummary[];
  selectedId: string | null;
  loading: boolean;
  error: unknown;
  disabled: boolean;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onRetry: () => void;
}) {
  if (loading) {
    return (
      <div className="space-y-2 p-2">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-16 w-full rounded-lg" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-3">
        <p className="text-[12px] text-muted-foreground" role="alert">
          {apiErrorMessage(error)}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-2"
          onClick={onRetry}
        >
          <RefreshCw />
          Tentar novamente
        </Button>
      </div>
    );
  }

  if (conversations.length === 0) {
    return (
      <div className="p-4 text-center">
        <MessagesSquare
          className="mx-auto size-5 text-muted-foreground/70"
          aria-hidden="true"
        />
        <p className="mt-2 text-[12px] text-muted-foreground">
          Nenhuma conversa ainda.
        </p>
      </div>
    );
  }

  return (
    <ul className="space-y-1 p-2" aria-label="Conversas do agente">
      {conversations.map((conversation) => {
        const selected = conversation.id === selectedId;

        return (
          <li key={conversation.id}>
            <div
              className={cn(
                "group flex items-start gap-1 rounded-lg border border-transparent transition-colors",
                selected
                  ? "border-primary/30 bg-primary/10"
                  : "hover:border-border hover:bg-muted/50",
              )}
            >
              <button
                type="button"
                onClick={() => onSelect(conversation.id)}
                disabled={disabled && !selected}
                aria-current={selected ? "true" : undefined}
                className="min-w-0 flex-1 px-2.5 py-2 text-left disabled:cursor-not-allowed disabled:opacity-60"
              >
                <p className="truncate text-[12.5px] font-medium">
                  {conversationTitle(conversation)}
                </p>
                <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-muted-foreground">
                  {conversation.lastMessagePreview ?? "Sem mensagens"}
                </p>
                <p className="mt-1 text-[10px] text-muted-foreground/70">
                  {conversation.messageCount.toLocaleString("pt-BR")}{" "}
                  {conversation.messageCount === 1 ? "mensagem" : "mensagens"}
                  {" · "}
                  {formatRelativeTime(conversation.updatedAt)}
                </p>
              </button>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    className="mt-1 mr-1 text-muted-foreground opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                    disabled={disabled}
                    aria-label={`Excluir conversa ${conversationTitle(conversation)}`}
                  >
                    <Trash2 />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Excluir conversa?</AlertDialogTitle>
                    <AlertDialogDescription>
                      O histórico de “{conversationTitle(conversation)}” será
                      removido permanentemente.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction
                      variant="destructive"
                      onClick={() => onDelete(conversation.id)}
                    >
                      Excluir
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function MobileConversationSelect({
  conversations,
  selectedId,
  disabled,
  onSelect,
}: {
  conversations: ConversationSummary[];
  selectedId: string | null;
  disabled: boolean;
  onSelect: (id: string) => void;
}) {
  return (
    <label className="block border-b border-border p-2 lg:hidden">
      <span className="sr-only">Conversa</span>
      <select
        value={selectedId ?? ""}
        onChange={(event) => {
          if (event.target.value) onSelect(event.target.value);
        }}
        disabled={disabled || conversations.length === 0}
        className="h-9 w-full rounded-lg border border-input bg-background px-2 text-[13px] disabled:opacity-60"
      >
        <option value="">Selecione uma conversa</option>
        {conversations.map((conversation) => (
          <option key={conversation.id} value={conversation.id}>
            {conversationTitle(conversation)}
          </option>
        ))}
      </select>
    </label>
  );
}

function ChatNotice({
  children,
  action,
}: {
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-warning/30 bg-warning/10 px-3 py-2 text-[12px] text-warning">
      <span className="flex items-start gap-2">
        <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
        <span>{children}</span>
      </span>
      {action}
    </div>
  );
}

function ChatAreaEmpty({
  agent,
  selectable,
  onCreate,
  creating,
}: {
  agent: AgentDetail;
  selectable: boolean;
  onCreate: () => void;
  creating: boolean;
}) {
  if (agent.status !== "ACTIVE") {
    return (
      <Empty className="min-h-[360px] border-0">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <TriangleAlert aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>Agente pausado</EmptyTitle>
          <EmptyDescription>
            Reative o agente para enviar mensagens e criar novas conversas.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  if (!agent.activeConfig) {
    return (
      <Empty className="min-h-[360px] border-0">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <TriangleAlert aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>Sem configuração ativa</EmptyTitle>
          <EmptyDescription>
            O chat usa o modelo e os parâmetros da configuração ativa. Crie uma
            versão para começar.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild>
            <Link to={`/agents/${agent.id}/configs/new`}>
              <Plus />
              Criar configuração
            </Link>
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  return (
    <Empty className="min-h-[360px] border-0">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <MessageSquare aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>Nenhuma conversa selecionada</EmptyTitle>
        <EmptyDescription>
          Crie uma nova conversa para testar as instruções, o modelo e os
          parâmetros deste agente.
        </EmptyDescription>
      </EmptyHeader>
      {selectable ? (
        <EmptyContent>
          <Button type="button" onClick={onCreate} disabled={creating}>
            {creating ? <Spinner /> : <Plus />}
            Nova conversa
          </Button>
        </EmptyContent>
      ) : null}
    </Empty>
  );
}

export function AgentChatPanel({ agent }: AgentChatPanelProps) {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const conversationId = searchParams.get("conversation");
  const startRequested = searchParams.get("start") === "1";
  const [draft, setDraft] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [streamState, setStreamState] = useState<StreamState | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const chatEnabled = canUseChat(agent);
  const conversationsQuery = useConversations(agent.id);
  const conversationQuery = useConversation(agent.id, conversationId);
  const createConversation = useCreateConversation();
  const deleteConversation = useDeleteConversation();

  const conversations = conversationsQuery.data?.data ?? [];
  const isStreaming = Boolean(
    streamState && streamState.conversationId === conversationId,
  );

  useEffect(() => {
    if (conversationId) return;

    const first = conversationsQuery.data?.data[0];
    if (!first) return;

    const next = new URLSearchParams(searchParams);
    next.set("conversation", first.id);
    setSearchParams(next, { replace: true });
  }, [conversationId, conversationsQuery.data, searchParams, setSearchParams]);

  useEffect(() => {
    if (!startRequested || !chatEnabled || conversationId) return;
    if (conversationsQuery.isLoading || createConversation.isPending) return;
    if (conversations.length > 0) return;

    const next = new URLSearchParams(searchParams);
    next.delete("start");
    setSearchParams(next, { replace: true });

    createConversation
      .mutateAsync({ agentId: agent.id })
      .then((conversation) => {
        const withConversation = new URLSearchParams(next);
        withConversation.set("conversation", conversation.id);
        setSearchParams(withConversation, { replace: true });
      })
      .catch((error: unknown) => setActionError(apiErrorMessage(error)));
  }, [
    startRequested,
    chatEnabled,
    conversationId,
    conversationsQuery.isLoading,
    createConversation,
    conversations.length,
    agent.id,
    searchParams,
    setSearchParams,
  ]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ block: "end", behavior: "smooth" });
  }, [conversationId, conversationQuery.data, streamState?.assistantContent]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  function selectConversation(id: string | null) {
    if (id && isStreaming) return;

    const next = new URLSearchParams(searchParams);
    if (id) next.set("conversation", id);
    else next.delete("conversation");
    next.delete("start");
    setSearchParams(next, { replace: true });
  }

  async function handleCreateConversation() {
    if (!chatEnabled || createConversation.isPending) return;

    setActionError(null);

    try {
      const conversation = await createConversation.mutateAsync({
        agentId: agent.id,
      });
      selectConversation(conversation.id);
    } catch (error) {
      setActionError(apiErrorMessage(error));
    }
  }

  async function handleDeleteConversation(id: string) {
    setActionError(null);

    try {
      await deleteConversation.mutateAsync({
        agentId: agent.id,
        conversationId: id,
      });

      if (conversationId === id) selectConversation(null);
    } catch (error) {
      setActionError(apiErrorMessage(error));
    }
  }

  async function handleSend() {
    const content = draft.trim();

    if (
      !chatEnabled ||
      !conversationId ||
      isStreaming ||
      !content ||
      content.length > MAX_CONTENT_LENGTH
    ) {
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setDraft("");
    setActionError(null);
    setStreamState({
      conversationId,
      userContent: content,
      assistantContent: "",
      model: agent.activeConfig?.model ?? null,
      errorMessage: null,
      assistantMessageId: null,
      startedAt: new Date().toISOString(),
    });

    let streamFailed = false;

    try {
      await streamAgentMessage(agent.id, conversationId, content, {
        signal: controller.signal,
        onEvent: (event: ChatStreamEvent) => {
          if (event.type === "error") {
            streamFailed = true;
          }

          setStreamState((current) => {
            if (!current || current.conversationId !== conversationId) {
              return current;
            }

            if (event.type === "start") {
              return {
                ...current,
                model: event.data.model,
                assistantMessageId: event.data.assistantMessageId,
              };
            }

            if (event.type === "delta") {
              return {
                ...current,
                assistantContent: current.assistantContent + event.data.content,
              };
            }

            if (event.type === "done") {
              return {
                ...current,
                assistantContent: event.data.content,
                model: event.data.model,
                assistantMessageId: event.data.assistantMessageId,
              };
            }

            return {
              ...current,
              errorMessage: event.data.message,
            };
          });
        },
      });
    } catch (error) {
      if (controller.signal.aborted) {
        setStreamState((current) =>
          current && current.conversationId === conversationId
            ? { ...current, errorMessage: "Geração interrompida." }
            : current,
        );
      } else {
        streamFailed = true;
        setActionError(apiErrorMessage(error));
      }
    } finally {
      abortRef.current = null;

      if (controller.signal.aborted) {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: chatKeys.conversationDetail(agent.id, conversationId),
        }),
        queryClient.invalidateQueries({
          queryKey: chatKeys.conversationList(agent.id),
        }),
      ]);

      setStreamState(null);

      if (!streamFailed) {
        setActionError(null);
      }
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void handleSend();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      void handleSend();
    }
  }

  function handleStop() {
    abortRef.current?.abort();
  }

  function handleRetry() {
    void conversationsQuery.refetch();
    if (conversationQuery.isError) void conversationQuery.refetch();
  }

  const selectedConversation = conversationQuery.data;
  const detailError = conversationQuery.error;
  const notFound =
    isApiError(detailError) &&
    detailError.status === 404 &&
    Boolean(conversationId);
  const streamForConversation =
    streamState && streamState.conversationId === conversationId
      ? streamState
      : null;
  const persistedMessages = selectedConversation?.messages ?? [];
  const localStreamAlreadyPersisted = Boolean(
    streamForConversation?.assistantMessageId &&
    persistedMessages.some(
      (message) => message.id === streamForConversation.assistantMessageId,
    ),
  );
  const messages: ChatMessage[] =
    streamForConversation && !localStreamAlreadyPersisted
      ? [
          ...persistedMessages,
          {
            id: `stream-user-${streamForConversation.startedAt}`,
            role: "USER",
            content: streamForConversation.userContent,
            createdAt: streamForConversation.startedAt,
            status: "COMPLETE",
            errorMessage: null,
            model: null,
            conversationId: streamForConversation.conversationId,
            updatedAt: streamForConversation.startedAt,
          },
          {
            id:
              streamForConversation.assistantMessageId ??
              `stream-assistant-${streamForConversation.startedAt}`,
            role: "ASSISTANT",
            content: streamForConversation.assistantContent,
            createdAt: streamForConversation.startedAt,
            status: streamForConversation.errorMessage ? "FAILED" : "COMPLETE",
            errorMessage: streamForConversation.errorMessage,
            model: streamForConversation.model,
            conversationId: streamForConversation.conversationId,
            updatedAt: streamForConversation.startedAt,
          },
        ]
      : persistedMessages;

  const remaining = MAX_CONTENT_LENGTH - draft.length;
  const canSend =
    chatEnabled &&
    Boolean(conversationId) &&
    !isStreaming &&
    draft.trim().length > 0 &&
    remaining >= 0;

  return (
    <section className="overflow-hidden rounded-lg border border-border bg-card">
      {!chatEnabled ? (
        <ChatNotice
          action={
            !agent.activeConfig ? (
              <Button variant="outline" size="sm" asChild>
                <Link to={`/agents/${agent.id}/configs/new`}>
                  Criar configuração
                </Link>
              </Button>
            ) : undefined
          }
        >
          {agent.status !== "ACTIVE"
            ? "Este agente está pausado. Reative-o para conversar."
            : "Este agente não possui configuração ativa. Crie uma versão para conversar."}
        </ChatNotice>
      ) : null}

      <div className="grid min-h-[560px] lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="flex min-h-0 flex-col border-b border-border lg:border-b-0 lg:border-r">
          <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
            <div>
              <h2 className="font-display text-lg leading-tight">Conversas</h2>
              <p className="text-[10px] text-muted-foreground">
                {conversations.length.toLocaleString("pt-BR")}{" "}
                {conversations.length === 1 ? "conversa" : "conversas"}
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => void handleCreateConversation()}
              disabled={!chatEnabled || createConversation.isPending}
            >
              {createConversation.isPending ? <Spinner /> : <Plus />}
              Nova
            </Button>
          </div>

          <MobileConversationSelect
            conversations={conversations}
            selectedId={conversationId}
            disabled={isStreaming}
            onSelect={selectConversation}
          />

          <div className="hidden min-h-0 flex-1 overflow-y-auto lg:block">
            <ConversationList
              conversations={conversations}
              selectedId={conversationId}
              loading={conversationsQuery.isPending}
              error={conversationsQuery.error}
              disabled={isStreaming}
              onSelect={selectConversation}
              onDelete={(id) => void handleDeleteConversation(id)}
              onRetry={handleRetry}
            />
          </div>
        </aside>

        <div className="flex min-h-0 flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
            <div className="min-w-0">
              <h2 className="truncate font-display text-lg leading-tight">
                {selectedConversation
                  ? conversationTitle(selectedConversation)
                  : "Chat do agente"}
              </h2>
              <p className="text-[10px] text-muted-foreground">
                {agent.activeConfig
                  ? `Modelo: ${agent.activeConfig.model ?? "fallback OLLAMA_MODEL"}`
                  : "Sem configuração ativa"}
              </p>
            </div>
            {isStreaming ? (
              <span className="flex items-center gap-1.5 text-[11px] text-primary">
                <Spinner className="size-3" />
                Gerando
              </span>
            ) : null}
          </div>

          <div
            className="min-h-[320px] flex-1 space-y-4 overflow-y-auto p-3 sm:p-4"
            role="log"
            aria-live="polite"
            aria-busy={isStreaming}
            aria-label="Histórico da conversa"
          >
            {conversationQuery.isPending && conversationId ? (
              <div className="space-y-4">
                <Skeleton className="ml-auto h-16 w-2/3 rounded-lg" />
                <Skeleton className="h-28 w-3/4 rounded-lg" />
              </div>
            ) : detailError ? (
              <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-6 text-center">
                <TriangleAlert
                  className="mx-auto size-5 text-destructive"
                  aria-hidden="true"
                />
                <p className="mt-2 text-[12px] text-muted-foreground">
                  {notFound
                    ? "A conversa não existe ou foi excluída."
                    : apiErrorMessage(detailError)}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={handleRetry}
                >
                  <RefreshCw />
                  Tentar novamente
                </Button>
              </div>
            ) : !conversationId ? (
              <ChatAreaEmpty
                agent={agent}
                selectable={chatEnabled}
                onCreate={() => void handleCreateConversation()}
                creating={createConversation.isPending}
              />
            ) : messages.length === 0 ? (
              <Empty className="min-h-[300px] border-0">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <MessageSquare aria-hidden="true" />
                  </EmptyMedia>
                  <EmptyTitle>Conversa vazia</EmptyTitle>
                  <EmptyDescription>
                    Envie a primeira mensagem para começar o histórico.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <>
                {messages.map((message) => (
                  <PersistedMessage key={message.id} message={message} />
                ))}
              </>
            )}
            <div ref={bottomRef} />
          </div>

          <div className="border-t border-border">
            {actionError ? (
              <div
                className="mx-3 mt-3 rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-[12px] text-destructive"
                role="alert"
              >
                {actionError}
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="p-3">
              <div className="flex items-end gap-2">
                <label htmlFor="agent-chat-message" className="sr-only">
                  Mensagem para o agente
                </label>
                <Textarea
                  id="agent-chat-message"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={handleKeyDown}
                  disabled={!chatEnabled || !conversationId || isStreaming}
                  maxLength={MAX_CONTENT_LENGTH}
                  rows={2}
                  placeholder={
                    !chatEnabled
                      ? "Chat indisponível para este agente."
                      : conversationId
                        ? "Escreva uma mensagem. Enter envia, Shift+Enter quebra linha."
                        : "Selecione ou crie uma conversa."
                  }
                  className="max-h-48 min-h-16 resize-y text-[13px]"
                />
                {isStreaming ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleStop}
                    className="h-9"
                  >
                    <Square />
                    Parar
                  </Button>
                ) : (
                  <Button type="submit" disabled={!canSend} className="h-9">
                    <Send />
                    Enviar
                  </Button>
                )}
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
                <span>
                  {isStreaming
                    ? "Resposta em andamento. Use Parar para interromper."
                    : isApiError(detailError) && detailError.status === 404
                      ? "Conversa indisponível."
                      : "Markdown é renderizado sem HTML bruto."}
                </span>
                <span
                  className={cn(
                    "font-mono tabular-nums",
                    remaining < 500 && "text-warning",
                  )}
                >
                  {draft.length.toLocaleString("pt-BR")} /{" "}
                  {MAX_CONTENT_LENGTH.toLocaleString("pt-BR")}
                </span>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
