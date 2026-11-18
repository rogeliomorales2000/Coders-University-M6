import { Link } from "react-router";
import { MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDateTime, formatRelativeTime } from "@/lib/format";
import type { AgentSummary } from "../api/types";
import { AgentActionsMenu } from "./agent-actions-menu";
import { AgentStatusBadge } from "./agent-status-badge";
import { AgentTriggerBadge } from "./agent-trigger-badge";

interface AgentCardProps {
  agent: AgentSummary;
  onDuplicate: (agent: AgentSummary) => void;
  onDelete: (agent: AgentSummary) => void;
}

export function AgentCard({ agent, onDuplicate, onDelete }: AgentCardProps) {
  return (
    <li className="rounded-lg border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Link
            to={`/agents/${agent.id}`}
            className="block truncate text-[15px] font-medium text-foreground underline-offset-4 hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
          >
            {agent.name}
          </Link>
          <p className="mt-1 line-clamp-2 text-[12px] text-muted-foreground">
            {agent.description ?? "Sem descrição"}
          </p>
        </div>
        <AgentActionsMenu
          agent={agent}
          onDuplicate={() => onDuplicate(agent)}
          onDelete={() => onDelete(agent)}
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <AgentStatusBadge status={agent.status} />
        <span className="rounded-md border border-border px-1.5 py-0.5">
          <AgentTriggerBadge
            triggerType={agent.activeConfig?.triggerType ?? "MANUAL"}
            cronExpression={agent.activeConfig?.cronExpression}
            showCron
          />
        </span>
      </div>

      <Button variant="outline" size="sm" className="mt-3 w-full" asChild>
        <Link to={`/agents/${agent.id}?tab=chat&start=1`}>
          <MessageSquare />
          Conversar
        </Link>
      </Button>

      <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-border/70 pt-3 text-[11px]">
        <div className="min-w-0">
          <dt className="technical-label">Modelo</dt>
          <dd
            className="truncate font-mono text-muted-foreground"
            title={agent.activeConfig?.model ?? undefined}
          >
            {agent.activeConfig?.model ?? "—"}
          </dd>
        </div>
        <div>
          <dt className="technical-label">Atualizado</dt>
          <dd className="text-muted-foreground">
            <time
              dateTime={agent.updatedAt}
              title={formatDateTime(agent.updatedAt)}
            >
              {formatRelativeTime(agent.updatedAt)}
            </time>
          </dd>
        </div>
      </dl>
    </li>
  );
}
