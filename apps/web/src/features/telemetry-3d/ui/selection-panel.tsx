import { Link } from "react-router";
import { Bot, Database, ExternalLink, PlugZap, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { SceneNode } from "../api/types";

const KIND_META = {
  agent: {
    label: "Agente",
    icon: Bot,
    href: (id: string) => `/agents/${id}/edit`,
  },
  mcp: { label: "MCP Server", icon: PlugZap, href: () => "/mcp" },
  rag: { label: "Documento RAG", icon: Database, href: () => "/rag" },
} as const;

function statusTone(
  status: string | undefined,
): "success" | "warning" | "danger" | "neutral" {
  const s = (status ?? "").toUpperCase();
  if (["ACTIVE", "SUCCESS", "COMPLETED", "RUNNING"].includes(s))
    return "success";
  if (["PROCESSING", "PENDING"].includes(s)) return "warning";
  if (["ERROR", "FAILED"].includes(s)) return "danger";
  return "neutral";
}

const toneClass: Record<string, string> = {
  success: "border-emerald-500/40 text-emerald-300 bg-emerald-500/10",
  warning: "border-amber-500/40 text-amber-300 bg-amber-500/10",
  danger: "border-rose-500/40 text-rose-300 bg-rose-500/10",
  neutral: "border-border/60 text-muted-foreground bg-muted/30",
};

export function SelectionPanel({
  node,
  onClose,
}: {
  node: SceneNode;
  onClose: () => void;
}) {
  const meta = KIND_META[node.kind];
  const Icon = meta.icon;
  const href = meta.href(node.id);
  const entries = Object.entries(node.meta).filter(
    ([, v]) => v !== null && v !== undefined && v !== "",
  );

  return (
    <aside className="flex h-full flex-col rounded-lg border border-border/60 bg-card/80 p-4 backdrop-blur">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-md border border-primary/40 bg-primary/10 text-primary">
            <Icon className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              {meta.label}
            </p>
            <h2
              className="mt-1 truncate font-display text-lg text-foreground"
              title={node.label}
            >
              {node.label}
            </h2>
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 shrink-0"
          onClick={onClose}
          aria-label="Fechar painel"
        >
          <X className="size-4" />
        </Button>
      </div>

      {node.status && (
        <div className="mt-3">
          <span
            className={cn(
              "inline-flex items-center rounded-sm border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em]",
              toneClass[statusTone(node.status)],
            )}
          >
            {node.status}
          </span>
        </div>
      )}

      {node.subtitle && (
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          {node.subtitle}
        </p>
      )}

      <dl className="mt-4 space-y-2 border-t border-border/50 pt-4">
        {entries.map(([key, value]) => (
          <div
            key={key}
            className="flex items-baseline justify-between gap-3 text-xs"
          >
            <dt className="shrink-0 font-mono uppercase tracking-[0.08em] text-muted-foreground">
              {key}
            </dt>
            <dd
              className="min-w-0 truncate text-right text-foreground/90"
              title={String(value)}
            >
              {String(value)}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-auto pt-5">
        <Button asChild variant="outline" size="sm" className="w-full">
          <Link to={href}>
            Abrir {meta.label.toLowerCase()}
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </aside>
  );
}
