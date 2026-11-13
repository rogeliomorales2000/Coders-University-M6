import { Database, Radio } from "lucide-react";
import { isMockMode } from "@/lib/env";
import { commonCopy } from "@/lib/copy";
import { cn } from "@/lib/utils";

interface ModeBadgeProps {
  className?: string;
  compact?: boolean;
}

export function ModeBadge({ className, compact = false }: ModeBadgeProps) {
  const label = isMockMode ? commonCopy.mockBadge : commonCopy.realBadge;
  const Icon = isMockMode ? Database : Radio;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border border-border bg-background/60 px-2 py-1 font-mono text-[11px] text-muted-foreground",
        className,
      )}
      title={
        isMockMode
          ? "As respostas vêm do MSW e não persistem ao recarregar."
          : "As respostas vêm da API configurada em VITE_API_URL."
      }
    >
      <span
        className={cn(
          "size-1.5 rounded-full",
          isMockMode ? "bg-warning" : "bg-success",
        )}
        aria-hidden="true"
      />
      {compact ? null : <Icon className="size-3" aria-hidden="true" />}
      {label}
    </span>
  );
}
