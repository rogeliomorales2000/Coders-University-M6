import { Command } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ResolvedSlashCommand } from "../commands";

interface SlashCommandPopupProps {
  id: string;
  commands: readonly ResolvedSlashCommand[];
  activeIndex: number;
  onSelect: (command: ResolvedSlashCommand) => void;
  onActiveIndexChange: (index: number) => void;
}

export function getSlashCommandOptionId(listId: string, commandId: string) {
  return `${listId}-option-${commandId}`;
}

export function SlashCommandPopup({
  id,
  commands,
  activeIndex,
  onSelect,
  onActiveIndexChange,
}: SlashCommandPopupProps) {
  if (commands.length === 0) return null;

  return (
    <div className="absolute right-0 bottom-full left-0 z-20 mb-2 px-1">
      <div className="overflow-hidden rounded-xl border border-border bg-card/96 shadow-[0_-10px_40px_rgba(0,0,0,0.32)] backdrop-blur-md">
        <div className="flex items-center gap-2 border-b border-border/70 px-3 py-2">
          <Command className="size-3 text-primary" aria-hidden="true" />
          <span className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
            Comandos
          </span>
        </div>
        <ul
          id={id}
          role="listbox"
          aria-label="Comandos disponíveis"
          className="max-h-64 overflow-y-auto p-1.5"
        >
          {commands.map((command, index) => {
            const active = index === activeIndex;
            const optionId = getSlashCommandOptionId(id, command.id);

            return (
              <li key={command.id} role="presentation">
                <button
                  id={optionId}
                  type="button"
                  role="option"
                  aria-selected={active}
                  aria-disabled={!command.enabled}
                  // Use onMouseDown to avoid stealing focus from textarea before selection.
                  onMouseDown={(event) => {
                    event.preventDefault();
                    if (command.enabled) onSelect(command);
                  }}
                  onMouseEnter={() => onActiveIndexChange(index)}
                  className={cn(
                    "flex w-full items-start gap-3 rounded-lg px-2.5 py-2.5 text-left transition-colors",
                    active
                      ? "bg-primary/12 text-foreground"
                      : "text-foreground hover:bg-muted/60",
                    !command.enabled && "cursor-not-allowed opacity-50",
                  )}
                >
                  <span className="mt-0.5 min-w-14 font-mono text-[12px] font-medium text-primary">
                    /{command.name}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[12px] leading-snug text-muted-foreground">
                      {command.description}
                    </span>
                    {!command.enabled ? (
                      <span className="mt-1 block font-mono text-[10px] text-muted-foreground/70">
                        indisponível agora
                      </span>
                    ) : null}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
