import { Bot, Plus, Send, Square } from "lucide-react";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  GLOBAL_CHAT_COMMANDS,
  filterSlashCommands,
  isSlashCommandContext,
  type ResolvedSlashCommand,
} from "../commands";
import { MAX_MESSAGE_LENGTH } from "../types";
import {
  SlashCommandPopup,
  getSlashCommandOptionId,
} from "./slash-command-popup";

export interface ManualAgentOption {
  id: string;
  name: string;
  description?: string | null;
}

interface ChatComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onStop: () => void;
  onNewConversation: () => void;
  isRouting: boolean;
  isStreaming: boolean;
  className?: string;
  /** Handlers keyed by SlashCommandDefinition.id. */
  commandHandlers?: Partial<Record<string, () => void>>;
  availableAgents?: ManualAgentOption[];
  onSelectPreferredAgent?: (agent: ManualAgentOption) => void;
  preferredAgentName?: string | null;
  onClearPreferredAgent?: () => void;
}

function formattedLimit() {
  return MAX_MESSAGE_LENGTH.toLocaleString("pt-BR");
}

function getFirstTokenEnd(value: string) {
  const whitespaceIndex = value.search(/\s/);
  return whitespaceIndex === -1 ? value.length : whitespaceIndex;
}

type PopupItem =
  | { kind: "command"; command: ResolvedSlashCommand }
  | { kind: "agent"; agent: ManualAgentOption };

function getAgentPickerQuery(value: string, cursor: number) {
  if (!value.toLowerCase().startsWith("/agentes")) return null;
  const rest = value.slice("/agentes".length);
  if (rest === "") return { active: true, query: "" };
  if (!rest.startsWith(" ")) return null;
  const queryStart = "/agentes ".length;
  if (cursor < queryStart) return null;
  return { active: true, query: value.slice(queryStart, cursor).trimStart() };
}

export function ChatComposer({
  value,
  onChange,
  onSubmit,
  onStop,
  onNewConversation,
  isRouting,
  isStreaming,
  className,
  commandHandlers,
  availableAgents = [],
  onSelectPreferredAgent,
  preferredAgentName,
  onClearPreferredAgent,
}: ChatComposerProps) {
  const inputId = useId();
  const hintId = useId();
  const listboxId = useId();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [cursor, setCursor] = useState<number>(value.length);
  const [activeIndex, setActiveIndex] = useState(0);

  const isBusy = isRouting || isStreaming;
  const overLimit = value.length > MAX_MESSAGE_LENGTH;

  const resolvedCommands = useMemo<ResolvedSlashCommand[]>(() => {
    const handlers: Partial<Record<string, () => void>> = {
      "new-conversation": onNewConversation,
      "clear-input": () => onChange(""),
      ...commandHandlers,
    };

    return GLOBAL_CHAT_COMMANDS.map((command) => {
      const run = handlers[command.id];
      const hasAction = typeof run === "function" || command.id === "go-agents";
      const enabled =
        hasAction &&
        (command.id === "new-conversation" || command.id === "retry-last"
          ? !isBusy
          : true);

      return {
        ...command,
        enabled,
        run,
      };
    });
  }, [commandHandlers, isBusy, onChange, onNewConversation]);

  const agentPicker = getAgentPickerQuery(value, cursor);
  const inSlashContext = !agentPicker && isSlashCommandContext(value, cursor);
  const commandQuery = inSlashContext
    ? value.slice(0, Math.min(cursor, getFirstTokenEnd(value)))
    : "";

  const filteredCommands = useMemo(
    () =>
      inSlashContext ? filterSlashCommands(resolvedCommands, commandQuery) : [],
    [inSlashContext, commandQuery, resolvedCommands],
  );

  const filteredAgents = useMemo(() => {
    if (!agentPicker) return [];
    const q = agentPicker.query.toLowerCase();
    return availableAgents.filter((agent) =>
      q ? agent.name.toLowerCase().includes(q) : true,
    );
  }, [agentPicker, availableAgents]);

  const items: PopupItem[] = agentPicker
    ? filteredAgents.map((agent) => ({ kind: "agent", agent }))
    : filteredCommands.map((command) => ({ kind: "command", command }));

  const isPopupOpen =
    items.length > 0 && (Boolean(agentPicker) || inSlashContext);
  const canSubmit =
    value.trim().length > 0 && !overLimit && !isBusy && !isPopupOpen;

  useEffect(() => {
    setActiveIndex(0);
  }, [commandQuery, agentPicker?.query, isPopupOpen]);

  useEffect(() => {
    if (!isPopupOpen) return;

    function handlePointerDown(event: MouseEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (!rootRef.current?.contains(target)) {
        setCursor(-1);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [isPopupOpen]);

  function closePopup() {
    setCursor(-1);
    setActiveIndex(0);
  }

  function focusTextarea(nextCursor: number) {
    requestAnimationFrame(() => {
      const textarea = textareaRef.current;
      if (!textarea) return;
      textarea.focus();
      textarea.setSelectionRange(nextCursor, nextCursor);
    });
  }

  function selectCommand(command: ResolvedSlashCommand) {
    if (!command.enabled) return;

    if (command.id === "go-agents") {
      // Enter agent picker mode: keep "/agentes " in input.
      const nextValue = "/agentes ";
      onChange(nextValue);
      setCursor(nextValue.length);
      setActiveIndex(0);
      focusTextarea(nextValue.length);
      command.run?.();
      // run for go-agents is no-op in manual mode; actual selection happens via agent picker.
      return;
    }

    if (command.requiresArgs) {
      const nextValue = `/${command.name} `;
      onChange(nextValue);
      setCursor(nextValue.length);
      setActiveIndex(0);
      focusTextarea(nextValue.length);
      return;
    }

    onChange("");
    setCursor(0);
    setActiveIndex(0);
    command.run?.();
    focusTextarea(0);
  }

  function selectAgent(agent: ManualAgentOption) {
    onChange("");
    setCursor(0);
    setActiveIndex(0);
    onSelectPreferredAgent?.(agent);
    focusTextarea(0);
  }

  function selectActiveItem() {
    const item = items[activeIndex] ?? items[0];
    if (!item) return;
    if (item.kind === "agent") selectAgent(item.agent);
    else selectCommand(item.command);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (canSubmit) onSubmit();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (isPopupOpen) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((current) => (current + 1) % items.length);
        return;
      }

      if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex(
          (current) => (current - 1 + items.length) % items.length,
        );
        return;
      }

      if (event.key === "Enter" && !event.nativeEvent.isComposing) {
        event.preventDefault();
        selectActiveItem();
        return;
      }

      if (event.key === "Tab") {
        event.preventDefault();
        selectActiveItem();
        return;
      }

      if (event.key === "Escape") {
        event.preventDefault();
        closePopup();
        return;
      }
    }

    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      if (canSubmit) onSubmit();
    }
  }

  const activeItem = isPopupOpen ? items[activeIndex] : undefined;
  const activeDescendant = activeItem
    ? activeItem.kind === "command"
      ? getSlashCommandOptionId(listboxId, activeItem.command.id)
      : `${listboxId}-agent-${activeItem.agent.id}`
    : undefined;

  return (
    <div className={cn("border-t border-border/70", className)}>
      <div className="safe-bottom mx-auto w-full max-w-3xl px-3 pt-3 sm:px-6">
        <div ref={rootRef} className="relative">
          {isPopupOpen ? (
            agentPicker ? (
              <div className="absolute right-0 bottom-full left-0 z-20 mb-2 px-1">
                <div className="overflow-hidden rounded-xl border border-border bg-card/96 shadow-[0_-10px_40px_rgba(0,0,0,0.32)] backdrop-blur-md">
                  <div className="flex items-center gap-2 border-b border-border/70 px-3 py-2">
                    <Bot className="size-3 text-primary" aria-hidden="true" />
                    <span className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
                      Agentes
                    </span>
                  </div>
                  <ul
                    id={listboxId}
                    role="listbox"
                    aria-label="Agentes disponíveis"
                    className="max-h-64 overflow-y-auto p-1.5"
                  >
                    {filteredAgents.map((agent, index) => {
                      const active = index === activeIndex;
                      const optionId = `${listboxId}-agent-${agent.id}`;
                      return (
                        <li key={agent.id} role="presentation">
                          <button
                            id={optionId}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onMouseDown={(event) => {
                              event.preventDefault();
                              selectAgent(agent);
                            }}
                            onMouseEnter={() => setActiveIndex(index)}
                            className={cn(
                              "flex w-full items-start gap-3 rounded-lg px-2.5 py-2.5 text-left transition-colors",
                              active
                                ? "bg-primary/12 text-foreground"
                                : "text-foreground hover:bg-muted/60",
                            )}
                          >
                            <span className="mt-0.5 min-w-14 font-mono text-[12px] font-medium text-primary">
                              @{agent.name}
                            </span>
                            <span className="min-w-0 flex-1 text-[12px] leading-snug text-muted-foreground">
                              {agent.description || "Agente disponível"}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            ) : (
              <SlashCommandPopup
                id={listboxId}
                commands={filteredCommands}
                activeIndex={activeIndex}
                onSelect={selectCommand}
                onActiveIndexChange={setActiveIndex}
              />
            )
          ) : null}

          <form
            onSubmit={handleSubmit}
            className={cn(
              "rounded-2xl border border-border bg-card/85 p-2 shadow-[0_-8px_40px_rgba(0,0,0,0.24)] transition-colors focus-within:border-primary/45",
              overLimit && "border-destructive/55",
            )}
          >
            <label htmlFor={inputId} className="sr-only">
              Mensagem para o chat global
            </label>
            <Textarea
              ref={textareaRef}
              id={inputId}
              value={value}
              onChange={(event) => {
                onChange(event.target.value);
                setCursor(
                  event.target.selectionStart ?? event.target.value.length,
                );
                setActiveIndex(0);
              }}
              onSelect={(event) => {
                const target = event.currentTarget;
                setCursor(target.selectionStart ?? target.value.length);
              }}
              onKeyDown={handleKeyDown}
              maxLength={MAX_MESSAGE_LENGTH}
              rows={1}
              autoFocus
              aria-describedby={hintId}
              aria-invalid={overLimit}
              aria-expanded={isPopupOpen}
              aria-haspopup="listbox"
              aria-controls={isPopupOpen ? listboxId : undefined}
              aria-activedescendant={activeDescendant}
              aria-autocomplete="list"
              role="combobox"
              placeholder="Pergunte alguma coisa..."
              className="max-h-48 min-h-14 resize-none border-0 bg-transparent px-2.5 py-2.5 text-[14px] shadow-none focus-visible:ring-0 aria-invalid:ring-0"
            />

            <div className="mt-1 flex items-center justify-between gap-2 px-0.5">
              <div className="flex min-w-0 items-center gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={onNewConversation}
                  disabled={isBusy}
                  aria-label="Nova conversa"
                  title="Nova conversa"
                >
                  <Plus />
                </Button>
                {preferredAgentName ? (
                  <button
                    type="button"
                    onClick={onClearPreferredAgent}
                    className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2 py-1 font-mono text-[10px] text-primary"
                    title="Remover agente preferido (o roteador volta a escolher livremente)"
                  >
                    <Bot className="size-3" />
                    {preferredAgentName}
                  </button>
                ) : null}
                <span
                  className={cn(
                    "font-mono text-[10px] text-muted-foreground/70",
                    overLimit && "text-destructive",
                  )}
                  aria-live="polite"
                >
                  {value.length.toLocaleString("pt-BR")} / {formattedLimit()}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {isBusy ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={onStop}
                    aria-label="Parar geração"
                  >
                    <Square className="size-3 fill-current" />
                    Parar
                  </Button>
                ) : (
                  <Button
                    type="submit"
                    size="sm"
                    disabled={!canSubmit}
                    aria-label="Enviar mensagem"
                  >
                    <Send className="size-3.5" />
                    Enviar
                  </Button>
                )}
              </div>
            </div>
          </form>
        </div>

        <p
          id={hintId}
          className="mt-2 flex items-center justify-center gap-1.5 pb-0.5 text-center font-mono text-[10px] text-muted-foreground/65"
        >
          {isRouting ? (
            <>
              <Spinner className="size-3" />
              Escolhendo o agente certo...
            </>
          ) : preferredAgentName ? (
            `Modo manual: mensagens vão direto para ${preferredAgentName}.`
          ) : (
            "Enter envia · Shift+Enter quebra linha · agente escolhido automaticamente"
          )}
        </p>
      </div>
    </div>
  );
}
