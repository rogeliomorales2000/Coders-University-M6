import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  Bot,
  Loader2,
  Plus,
  RefreshCw,
  SearchX,
  TriangleAlert,
} from "lucide-react";
import { PageHeader } from "@/components/app-shell/page-header";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import type {
  AgentStatus,
  AgentSummary,
  TriggerType,
} from "@/features/agents/api/types";
import { useAgents } from "@/features/agents/api/agents.queries";
import { apiErrorMessage } from "@/features/agents/lib/error-mapping";
import { AgentCard } from "@/features/agents/components/agent-card";
import { AgentFilters } from "@/features/agents/components/agent-filters";
import { AgentListPagination } from "@/features/agents/components/agent-list-pagination";
import { AgentTable } from "@/features/agents/components/agent-table";
import { DuplicateAgentDialog } from "@/features/agents/components/duplicate-agent-dialog";
import { DeleteAgentDialog } from "@/features/agents/components/delete-agent-dialog";
import { formatNumber } from "@/lib/format";

function parsePage(value: string | null) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
}

function parseStatus(value: string | null): AgentStatus | undefined {
  return value === "ACTIVE" || value === "INACTIVE" ? value : undefined;
}

function parseTriggerType(value: string | null): TriggerType | undefined {
  return value === "MANUAL" || value === "CRON" ? value : undefined;
}

function AgentListSkeleton() {
  return (
    <div>
      <div className="hidden overflow-hidden rounded-lg border border-border bg-card md:block">
        <div className="space-y-0 divide-y divide-border">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="flex h-12 items-center gap-6 px-4">
              <div className="flex-1 space-y-1">
                <Skeleton className="h-3 w-48" />
                <Skeleton className="h-2.5 w-64 max-w-full" />
              </div>
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-3 w-20" />
            </div>
          ))}
        </div>
      </div>
      <div className="space-y-3 md:hidden">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="rounded-lg border border-border bg-card p-4"
          >
            <Skeleton className="h-4 w-40" />
            <Skeleton className="mt-2 h-3 w-full" />
            <Skeleton className="mt-3 h-5 w-24" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function AgentsListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get("q") ?? "";
  const status = parseStatus(searchParams.get("status"));
  const triggerType = parseTriggerType(searchParams.get("triggerType"));
  const page = parsePage(searchParams.get("page"));
  const pageSize = searchParams.get("pageSize") === "50" ? 50 : 20;

  const [searchValue, setSearchValue] = useState(q);
  const [duplicateId, setDuplicateId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AgentSummary | null>(null);

  useEffect(() => {
    setSearchValue(q);
  }, [q]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (searchValue.trim() === q) return;

      const next = new URLSearchParams(searchParams);
      const trimmed = searchValue.trim();

      if (trimmed) next.set("q", trimmed);
      else next.delete("q");
      next.delete("page");
      setSearchParams(next, { replace: true });
    }, 300);

    return () => window.clearTimeout(timer);
  }, [searchValue, q, searchParams, setSearchParams]);

  const query = useAgents({
    page,
    pageSize,
    q: q || undefined,
    status,
    triggerType,
  });

  const hasFilters = Boolean(q || status || triggerType);
  const total = query.data?.meta.total;

  function updateParam(key: string, value: string | undefined) {
    const next = new URLSearchParams(searchParams);

    if (value === undefined || value === "") next.delete(key);
    else next.set(key, value);
    next.delete("page");
    setSearchParams(next, { replace: true });
  }

  function clearFilters() {
    const next = new URLSearchParams(searchParams);
    next.delete("q");
    next.delete("status");
    next.delete("triggerType");
    next.delete("page");
    setSearchParams(next, { replace: true });
    setSearchValue("");
  }

  function goToPage(nextPage: number) {
    const next = new URLSearchParams(searchParams);
    if (nextPage <= 1) next.delete("page");
    else next.set("page", String(nextPage));
    setSearchParams(next, { replace: true });
  }

  function changePageSize(nextPageSize: number) {
    const next = new URLSearchParams(searchParams);
    next.set("pageSize", String(nextPageSize));
    next.delete("page");
    setSearchParams(next, { replace: true });
  }

  const description =
    total === undefined
      ? "Carregando agentes…"
      : total === 0
        ? "Nenhum agente cadastrado"
        : `${formatNumber(total)} ${total === 1 ? "agente" : "agentes"} no total`;

  const resultLabel =
    total === undefined
      ? "Carregando…"
      : `${formatNumber(total)} ${total === 1 ? "resultado" : "resultados"}`;

  function renderContent() {
    if (query.isPending) return <AgentListSkeleton />;

    if (query.isError) {
      return (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-8 text-center">
          <TriangleAlert
            className="mx-auto size-5 text-destructive"
            aria-hidden="true"
          />
          <h2 className="mt-3 font-display text-xl">
            Não foi possível carregar os agentes
          </h2>
          <p className="mt-1 text-[13px] text-muted-foreground" role="alert">
            {apiErrorMessage(query.error)}
          </p>
          <Button
            type="button"
            variant="outline"
            className="mt-4"
            onClick={() => void query.refetch()}
          >
            <RefreshCw />
            Tentar novamente
          </Button>
        </div>
      );
    }

    if (!query.data || query.data.data.length === 0) {
      if (hasFilters) {
        return (
          <Empty className="border border-dashed bg-card">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <SearchX aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>Nenhum agente encontrado</EmptyTitle>
              <EmptyDescription>
                Ajuste a busca ou os filtros para ver outros resultados.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button type="button" variant="outline" onClick={clearFilters}>
                Limpar filtros
              </Button>
            </EmptyContent>
          </Empty>
        );
      }

      return (
        <Empty className="border border-dashed bg-card">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Bot aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>Nenhum agente cadastrado</EmptyTitle>
            <EmptyDescription>
              Crie o primeiro agente para configurar instruções, gatilho e
              parâmetros de modelo.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild>
              <Link to="/agents/new">
                <Plus />
                Criar primeiro agente
              </Link>
            </Button>
          </EmptyContent>
        </Empty>
      );
    }

    const agents = query.data.data;

    return (
      <>
        <div className="hidden overflow-hidden rounded-lg border border-border bg-card md:block">
          <AgentTable
            agents={agents}
            onDuplicate={(agent) => setDuplicateId(agent.id)}
            onDelete={(agent) => setDeleteTarget(agent)}
          />
          <AgentListPagination
            meta={query.data.meta}
            onPageChange={goToPage}
            onPageSizeChange={changePageSize}
          />
        </div>

        <div className="md:hidden">
          <ul className="space-y-3">
            {agents.map((agent) => (
              <AgentCard
                key={agent.id}
                agent={agent}
                onDuplicate={(item) => setDuplicateId(item.id)}
                onDelete={(item) => setDeleteTarget(item)}
              />
            ))}
          </ul>
          <div className="mt-4 rounded-lg border border-border bg-card">
            <AgentListPagination
              meta={query.data.meta}
              onPageChange={goToPage}
              onPageSizeChange={changePageSize}
            />
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Agentes"
        description={description}
        actions={
          <Button asChild>
            <Link to="/agents/new">
              <Plus />
              Novo agente
            </Link>
          </Button>
        }
      />

      <AgentFilters
        q={searchValue}
        status={status}
        triggerType={triggerType}
        hasFilters={hasFilters}
        resultLabel={resultLabel}
        onQChange={setSearchValue}
        onStatusChange={(value) => updateParam("status", value)}
        onTriggerTypeChange={(value) => updateParam("triggerType", value)}
        onClear={clearFilters}
      />

      {query.isFetching && !query.isPending ? (
        <p
          className="mb-2 flex items-center gap-1.5 text-[11px] text-muted-foreground"
          aria-live="polite"
        >
          <Loader2 className="size-3 animate-spin" aria-hidden="true" />
          Atualizando lista
        </p>
      ) : null}

      {renderContent()}

      <DuplicateAgentDialog
        agentId={duplicateId}
        open={Boolean(duplicateId)}
        onOpenChange={(open) => {
          if (!open) setDuplicateId(null);
        }}
      />

      <DeleteAgentDialog
        agent={deleteTarget}
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        onDeleted={() => setDeleteTarget(null)}
      />
    </>
  );
}
