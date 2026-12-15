import { Bot, ArrowUpRight, Sparkles, TriangleAlert } from "lucide-react";
import { useEffect, useRef } from "react";
import { MarkdownContent } from "@/features/chat/components/markdown-content";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import type { GlobalChatMessage } from "../types";

const SUGGESTIONS = [
  "Classifique este chamado por urgência e time responsável.",
  "Resuma a reunião de ontem em decisões e próximos passos.",
  "Analise este contrato e aponte as cláusulas de risco.",
];

interface ChatThreadProps {
  messages: GlobalChatMessage[];
  isRouting: boolean;
  isStreaming: boolean;
  onSelectSuggestion: (prompt: string) => void;
}

function EmptyThread({
  onSelectSuggestion,
}: Pick<ChatThreadProps, "onSelectSuggestion">) {
  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col items-center px-4 pt-24 pb-48 text-center sm:px-6 sm:pt-32">
      <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/8 px-3 py-1.5">
        <span className="relative flex size-2">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary/60" />
          <span className="relative inline-flex size-2 rounded-full bg-primary" />
        </span>
        <span className="font-mono text-[10px] tracking-[0.18em] text-primary uppercase">
          Canal aberto
        </span>
      </div>

      <h1
        aria-label="Um canal. Todos os especialistas."
        className="mt-7 max-w-2xl font-display text-[2.7rem] leading-[0.95] tracking-[-0.03em] text-balance sm:text-[4.4rem]"
      >
        Um canal.
        <br />
        <em className="text-primary">Todos os especialistas.</em>
      </h1>

      <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-muted-foreground sm:text-base">
        Escreva o que você precisa. O roteador lê o contexto da conversa,
        escolhe o agente mais adequado e abre o caminho para a resposta.
      </p>

      <div className="mt-3 flex items-center gap-2 text-[11px] text-muted-foreground/75">
        <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
        <span>Roteamento automático com preferência pelo agente atual</span>
      </div>

      <div className="mt-10 grid w-full gap-2 text-left sm:grid-cols-3">
        {SUGGESTIONS.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            onClick={() => onSelectSuggestion(suggestion)}
            className="group flex min-h-24 flex-col justify-between rounded-xl border border-border bg-card/45 px-3.5 py-3 text-left transition-colors hover:border-primary/35 hover:bg-card/80 focus-visible:border-primary/50"
          >
            <span className="text-[12px] leading-snug text-muted-foreground group-hover:text-foreground">
              {suggestion}
            </span>
            <ArrowUpRight
              className="mt-4 size-3.5 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary"
              aria-hidden="true"
            />
          </button>
        ))}
      </div>
    </section>
  );
}

function UserMessage({ message }: { message: GlobalChatMessage }) {
  return (
    <article
      className="flex flex-col items-end gap-2"
      aria-label="Sua mensagem"
    >
      <span className="technical-label pr-1">Você</span>
      <div className="max-w-[min(36rem,88%)] rounded-2xl rounded-br-md border border-primary/20 bg-primary px-4 py-3 text-[14px] leading-relaxed text-primary-foreground shadow-[0_8px_30px_rgba(0,0,0,0.18)]">
        <p className="whitespace-pre-wrap break-words">{message.content}</p>
      </div>
    </article>
  );
}

function AssistantMessage({ message }: { message: GlobalChatMessage }) {
  const isFailed = message.status === "FAILED";

  return (
    <article
      className="flex gap-3 sm:gap-4"
      aria-label={`Resposta de ${message.agentName ?? "agente"}`}
    >
      <div className="mt-5 grid size-8 shrink-0 place-items-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
        <Bot className="size-4" aria-hidden="true" />
      </div>

      <div className="min-w-0 flex-1">
        <header className="flex flex-wrap items-center gap-x-2 gap-y-1 px-1">
          <span className="font-mono text-[11px] font-medium tracking-wide text-foreground">
            {message.agentName ?? "Agente"}
          </span>
          <span className="hidden h-3 w-px bg-border sm:block" />
          <span className="font-mono text-[10px] text-muted-foreground">
            {message.status === "STREAMING" ? "respondendo" : "resposta"}
          </span>
        </header>

        <div
          className={cn(
            "mt-2 rounded-2xl rounded-tl-md border border-border bg-card/70 px-4 py-3.5 text-[14px] leading-relaxed shadow-sm",
            isFailed && "border-destructive/35 bg-destructive/5",
          )}
        >
          {message.content ? (
            <div className="min-w-0">
              <MarkdownContent content={message.content} />
              {message.status === "STREAMING" ? (
                <span
                  className="ml-0.5 inline-block h-4 w-1.5 animate-pulse rounded-full bg-primary align-text-bottom"
                  aria-hidden="true"
                />
              ) : null}
            </div>
          ) : message.status === "STREAMING" ? (
            <p className="flex items-center gap-2 text-muted-foreground">
              <Spinner className="size-3.5" />
              Preparando a resposta...
            </p>
          ) : null}

          {isFailed ? (
            <p
              role="alert"
              className="mt-3 flex items-start gap-2 border-t border-destructive/20 pt-3 text-[12px] leading-snug text-destructive"
            >
              <TriangleAlert
                className="mt-0.5 size-3.5 shrink-0"
                aria-hidden="true"
              />
              {message.errorMessage || "Não foi possível concluir a resposta."}
            </p>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function RoutingIndicator() {
  return (
    <div
      className="flex items-center gap-3 rounded-xl border border-border/80 bg-card/40 px-3.5 py-3"
      role="status"
      aria-live="polite"
    >
      <span className="grid size-8 place-items-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
        <Spinner className="size-4" />
      </span>
      <span>
        <span className="block text-[12px] font-medium text-foreground">
          Escolhendo o especialista
        </span>
        <span className="mt-0.5 block text-[11px] text-muted-foreground">
          Comparando o pedido com os agentes ativos.
        </span>
      </span>
    </div>
  );
}

export function ChatThread({
  messages,
  isRouting,
  isStreaming,
  onSelectSuggestion,
}: ChatThreadProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      block: "end",
      behavior: isStreaming ? "auto" : "smooth",
    });
  }, [messages, isRouting, isStreaming]);

  if (messages.length === 0 && !isRouting) {
    return <EmptyThread onSelectSuggestion={onSelectSuggestion} />;
  }

  return (
    <div
      role="log"
      aria-live="polite"
      aria-label="Histórico do chat global"
      className="mx-auto flex w-full max-w-3xl flex-col gap-7 px-4 pt-20 pb-44 sm:px-6 sm:pt-24"
    >
      {messages.map((message) =>
        message.role === "USER" ? (
          <UserMessage key={message.id} message={message} />
        ) : (
          <AssistantMessage key={message.id} message={message} />
        ),
      )}

      {isRouting ? <RoutingIndicator /> : null}

      <div ref={bottomRef} className="h-1 scroll-mb-40" aria-hidden="true" />
    </div>
  );
}
