import { useState } from "react";
import { Check, Layers, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateTime } from "@/lib/format";
import type { AgentConfig } from "../api/types";
import { useActivateAgentConfig, useAgentConfigs } from "../api/agents.queries";
import { apiErrorMessage } from "../lib/error-mapping";
import { AgentSpecSheet } from "./agent-spec-sheet";
import { AgentTriggerBadge } from "./agent-trigger-badge";

interface AgentConfigHistoryProps {
  agentId: string;
}

export function AgentConfigHistory({ agentId }: AgentConfigHistoryProps) {
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const query = useAgentConfigs(agentId, { page, pageSize });
  const activateConfig = useActivateAgentConfig();
  const [selectedConfig, setSelectedConfig] = useState<AgentConfig | null>(
    null,
  );
  const [activateTarget, setActivateTarget] = useState<AgentConfig | null>(
    null,
  );

  function confirmActivation() {
    if (!activateTarget) return;

    activateConfig.mutate(
      { id: agentId, configId: activateTarget.id },
      {
        onSuccess: (config) => {
          toast.success(`Versão ${config.version} ativada.`);
          setActivateTarget(null);
        },
        onError: (error) => {
          toast.error(apiErrorMessage(error));
        },
      },
    );
  }

  if (query.isPending) {
    return (
      <div className="space-y-2 rounded-lg border border-border bg-card p-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-14 w-full" />
        ))}
      </div>
    );
  }

  if (query.isError) {
    return (
      <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-6 text-center">
        <p className="text-sm text-destructive" role="alert">
          {apiErrorMessage(query.error)}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-3"
          onClick={() => void query.refetch()}
        >
          Tentar novamente
        </Button>
      </div>
    );
  }

  if (!query.data || query.data.data.length === 0) {
    return (
      <Empty className="border border-dashed">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Layers aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>Sem histórico de configurações</EmptyTitle>
          <EmptyDescription>
            Crie a primeira versão para registrar os parâmetros do agente.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const { meta, data } = query.data;

  return (
    <>
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <ul className="divide-y divide-border">
          {data.map((config) => (
            <li
              key={config.id}
              className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-md border border-border bg-background/60 font-mono text-[12px] text-muted-foreground">
                  v{config.version}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-medium">
                      Versão {config.version}
                    </span>
                    {config.isActive ? (
                      <Badge
                        variant="outline"
                        className="gap-1 border-primary/40 bg-primary/10 text-[10px] text-primary"
                      >
                        <Check aria-hidden="true" />
                        Ativa
                      </Badge>
                    ) : null}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                    <AgentTriggerBadge
                      triggerType={config.triggerType}
                      cronExpression={config.cronExpression}
                      showCron
                    />
                    <span className="font-mono">
                      {config.model ?? "sem modelo"}
                    </span>
                    {config.requireApproval ? (
                      <span className="text-primary">
                        aprovação obrigatória
                      </span>
                    ) : null}
                    <time
                      dateTime={config.createdAt}
                      title={formatDateTime(config.createdAt)}
                    >
                      {formatDateTime(config.createdAt)}
                    </time>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2 sm:pl-3">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedConfig(config)}
                >
                  Ver detalhes
                </Button>
                {!config.isActive ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setActivateTarget(config)}
                  >
                    Ativar
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>

        <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3">
          <p className="text-[12px] text-muted-foreground">
            {data.length} de {meta.total} versões
          </p>
          <div className="flex items-center gap-2">
            <span className="text-[12px] text-muted-foreground tabular-nums">
              Página {meta.page} de {meta.totalPages}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={meta.page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              Anterior
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={meta.page >= meta.totalPages}
              onClick={() => setPage((current) => current + 1)}
            >
              Próxima
            </Button>
          </div>
        </div>
      </div>

      <AgentSpecSheet
        config={selectedConfig}
        open={Boolean(selectedConfig)}
        onOpenChange={(open) => {
          if (!open) setSelectedConfig(null);
        }}
      />

      <AlertDialog
        open={Boolean(activateTarget)}
        onOpenChange={(open) => {
          if (!open) setActivateTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Ativar a versão {activateTarget?.version}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              A versão ativa atual será desativada, mas continuará disponível no
              histórico. O agente passa a usar os parâmetros da versão{" "}
              {activateTarget?.version}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={activateConfig.isPending}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmActivation}
              disabled={activateConfig.isPending}
            >
              {activateConfig.isPending ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : null}
              Ativar versão {activateTarget?.version}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
