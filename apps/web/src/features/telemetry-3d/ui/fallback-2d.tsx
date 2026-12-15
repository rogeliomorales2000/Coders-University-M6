import { Bot, Database, PlugZap } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SceneNode, SceneNodeKind } from "../api/types";

const KIND_META: Record<
  SceneNodeKind,
  { label: string; icon: typeof Bot; color: string }
> = {
  agent: {
    label: "Agentes",
    icon: Bot,
    color: "text-cyan-300 border-cyan-500/30 bg-cyan-500/10",
  },
  mcp: {
    label: "MCPs",
    icon: PlugZap,
    color: "text-violet-300 border-violet-500/30 bg-violet-500/10",
  },
  rag: {
    label: "RAG",
    icon: Database,
    color: "text-emerald-300 border-emerald-500/30 bg-emerald-500/10",
  },
};

export function Fallback2D({
  nodes,
  onSelect,
  selectedId,
}: {
  nodes: SceneNode[];
  onSelect: (node: SceneNode) => void;
  selectedId: string | null;
}) {
  const groups: SceneNodeKind[] = ["agent", "mcp", "rag"];

  return (
    <div className="h-full w-full overflow-auto rounded-lg border border-border/60 bg-card/40 p-4">
      <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
        Visualização 2D (WebGL indisponível)
      </p>
      <div className="grid gap-4 md:grid-cols-3">
        {groups.map((kind) => {
          const meta = KIND_META[kind];
          const Icon = meta.icon;
          const items = nodes.filter((n) => n.kind === kind);
          return (
            <section key={kind} aria-label={meta.label}>
              <div className="mb-2 flex items-center gap-2">
                <span
                  className={cn(
                    "grid size-7 place-items-center rounded-md border",
                    meta.color,
                  )}
                >
                  <Icon className="size-3.5" aria-hidden="true" />
                </span>
                <h3 className="font-mono text-xs uppercase tracking-[0.1em] text-foreground">
                  {meta.label}
                </h3>
                <span className="text-xs text-muted-foreground">
                  ({items.length})
                </span>
              </div>
              <ul className="space-y-1.5">
                {items.length === 0 && (
                  <li className="rounded-md border border-dashed border-border/50 px-3 py-2 text-xs text-muted-foreground">
                    Nenhum item.
                  </li>
                )}
                {items.map((node) => (
                  <li key={node.id}>
                    <button
                      type="button"
                      onClick={() => onSelect(node)}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-xs transition-colors",
                        selectedId === node.id
                          ? "border-primary/60 bg-primary/10 text-foreground"
                          : "border-border/50 bg-background/30 text-muted-foreground hover:border-border hover:text-foreground",
                      )}
                    >
                      <span className="truncate">{node.label}</span>
                      {node.status && (
                        <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.06em] opacity-80">
                          {node.status}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
