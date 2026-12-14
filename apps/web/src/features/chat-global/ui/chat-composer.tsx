import { Plus, Send, Square } from "lucide-react";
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
}

function formattedLimit() {
  return MAX_MESSAGE_LENGTH.toLocaleString("pt-BR");
}

function getFirstTokenEnd(value: string) {
  const whitespaceIndex = value.search(/\s/);
  return whitespaceIndex === -1 ? value.length : whitespaceIndex;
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
      const enabled =
        typeof run === "function" &&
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

  const inSlashContext = isSlashCommandContext(value, cursor);
  const query = inSlashContext
    ? value.slice(0, Math.min(cursor, getFirstTokenEnd(value)))
    : "";
  const filteredCommands = useMemo(
    () => (inSlashContext ? filterSlashCommands(resolvedCommands, query) : []),
    [inSlashContext, query, resolvedCommands],
  );
  const isPopupOpen = inSlashContext && filteredCommands.length > 0;
  const canSubmit =
    value.trim().length > 0 && !overLimit && !isBusy && !isPopupOpen;

  useEffect(() => {
    setActiveIndex(0);
  }, [query, isPopupOpen]);

  useEffect(() => {
    if (!isPopupOpen) return;

    function handlePointerDown(event: MouseEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (!rootRef.current?.contains(target)) {
        // Close by moving cursor outside command context via state: easiest is to blur context by collapsing cursor after token.
        // We keep text intact and just hide popup by setting cursor to an invalid command context position.
        setCursor(-1);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [isPopupOpen]);

  function closePopup() {
    // Move cursor to end-of-first-token marker in state to break command context without changing text.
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

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (canSubmit) onSubmit();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (isPopupOpen) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((current) => (current + 1) % filteredCommands.length);
        return;
      }

      if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex(
          (current) =>
            (current - 1 + filteredCommands.length) % filteredCommands.length,
        );
        return;
      }

      if (event.key === "Enter" && !event.nativeEvent.isComposing) {
        event.preventDefault();
        const command = filteredCommands[activeIndex] ?? filteredCommands[0];
        if (command) selectCommand(command);
        return;
      }

      if (event.key === "Tab") {
        event.preventDefault();
        const command = filteredCommands[activeIndex] ?? filteredCommands[0];
        if (command) selectCommand(command);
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

  const activeCommand = isPopupOpen ? filteredCommands[activeIndex] : undefined;
  const activeDescendant =
    isPopupOpen && activeCommand
      ? getSlashCommandOptionId(listboxId, activeCommand.id)
      : undefined;

  return (
    <div className={cn("border-t border-border/70", className)}>
      <div className="safe-bottom mx-auto w-full max-w-3xl px-3 pt-3 sm:px-6">
        <div ref={rootRef} className="relative">
          {isPopupOpen ? (
            <SlashCommandPopup
              id={listboxId}
              commands={filteredCommands}
              activeIndex={activeIndex}
              onSelect={selectCommand}
              onActiveIndexChange={setActiveIndex}
            />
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
          ) : (
            "Enter envia · Shift+Enter quebra linha · agente escolhido automaticamente"
          )}
        </p>
      </div>
    </div>
  );
}
