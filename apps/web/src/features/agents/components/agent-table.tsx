import { Link } from "react-router";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateTime, formatRelativeTime } from "@/lib/format";
import type { AgentSummary } from "../api/types";
import { AgentActionsMenu } from "./agent-actions-menu";
import { AgentStatusBadge } from "./agent-status-badge";
import { AgentTriggerBadge } from "./agent-trigger-badge";

interface AgentTableProps {
  agents: AgentSummary[];
  onDuplicate: (agent: AgentSummary) => void;
  onDelete: (agent: AgentSummary) => void;
}

export function AgentTable({ agents, onDuplicate, onDelete }: AgentTableProps) {
  return (
    <Table>
      <TableCaption className="sr-only">
        Lista de agentes cadastrados
      </TableCaption>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="w-[38%] pl-4">Agente</TableHead>
          <TableHead className="w-24">Status</TableHead>
          <TableHead className="w-44">Gatilho</TableHead>
          <TableHead className="w-40">Modelo</TableHead>
          <TableHead className="w-32">Atualizado</TableHead>
          <TableHead className="w-12 pr-4 text-right">
            <span className="sr-only">Ações</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {agents.map((agent) => (
          <TableRow key={agent.id} className="h-12">
            <TableCell className="max-w-0 pl-4">
              <Link
                to={`/agents/${agent.id}`}
                className="block truncate text-[13px] font-medium text-foreground underline-offset-4 hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
              >
                {agent.name}
              </Link>
              <p
                className="truncate text-[11px] text-muted-foreground"
                title={agent.description ?? undefined}
              >
                {agent.description ?? "Sem descrição"}
              </p>
            </TableCell>
            <TableCell>
              <AgentStatusBadge status={agent.status} />
            </TableCell>
            <TableCell>
              <AgentTriggerBadge
                triggerType={agent.activeConfig?.triggerType ?? "MANUAL"}
                cronExpression={agent.activeConfig?.cronExpression}
                showCron
              />
            </TableCell>
            <TableCell className="max-w-40">
              <span
                className="block truncate font-mono text-[11px] text-muted-foreground"
                title={agent.activeConfig?.model ?? undefined}
              >
                {agent.activeConfig?.model ?? "—"}
              </span>
            </TableCell>
            <TableCell>
              <time
                dateTime={agent.updatedAt}
                title={formatDateTime(agent.updatedAt)}
                className="text-[12px] whitespace-nowrap text-muted-foreground"
              >
                {formatRelativeTime(agent.updatedAt)}
              </time>
            </TableCell>
            <TableCell className="pr-2 text-right">
              <AgentActionsMenu
                agent={agent}
                onDuplicate={() => onDuplicate(agent)}
                onDelete={() => onDelete(agent)}
              />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
