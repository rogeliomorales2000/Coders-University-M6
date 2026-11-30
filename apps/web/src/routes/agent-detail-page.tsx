import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import {
  ArrowLeft,
  Layers,
  MessageSquare,
  Pencil,
  Plus,
  RefreshCw,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  formatDateTime,
  formatRelativeTime,
  formatTemperature,
} from "@/lib/format";
import { isApiError } from "@/lib/api-client";
import { useAgent } from "@/features/agents/api/agents.queries";
import type { AgentConfig, AgentDetail } from "@/features/agents/api/types";
import { AgentActionsMenu } from "@/features/agents/components/agent-actions-menu";
import { AgentConfigHistory } from "@/features/agents/components/agent-config-history";
import { AgentConfigSpec } from "@/features/agents/components/agent-config-spec";
import { AgentStatusBadge } from "@/features/agents/components/agent-status-badge";
import { AgentTriggerBadge } from "@/features/agents/components/agent-trigger-badge";
import { CopyButton } from "@/features/agents/components/copy-button";
import { DeleteAgentDialog } from "@/features/agents/components/delete-agent-dialog";
import { DuplicateAgentDialog } from "@/features/agents/components/duplicate-agent-dialog";
import { apiErrorMessage } from "@/features/agents/lib/error-mapping";
import { AgentChatPanel } from "@/features/chat/components/agent-chat-panel";
import { useState } from "react";
import { NotFoundPage } from "./not-found-page";

const TABS = [
  "visao-geral",
  "instrucoes",
  "configuracao",
  "historico",
  "chat",
] as const;
type AgentTab = (typeof TABS)[number];

function normalizeTab(value: string | null): AgentTab {
  return TABS.includes(value as AgentTab) ? (value as AgentTab) : "visao-geral";
}

function InfoRow({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`grid gap-1 border-t border-border/70 px-4 py-3 sm:grid-cols-[120px_1fr] sm:items-start sm:gap-3 ${className ?? ""}`}
    >
      <dt className="technical-label pt-0.5">{label}</dt>
      <dd className="min-w-0 break-words text-[13px]">{children}</dd>
    </div>
  );
}

function getConfigValueRows(config: AgentConfig | null) {
  if (!config) return null;

  return (
    <dl>
      <InfoRow label="Versão">
        <span className="font-mono">v{config.version}</span>
        {config.isActive ? (
          <span className="ml-2 text-[11px] text-primary">ativa</span>
        ) : null}
      </InfoRow>
      <InfoRow label="Gatilho">
        <AgentTriggerBadge
          triggerType={config.triggerType}
          cronExpression={config.cronExpression}
          showCron
        />
      </InfoRow>
      <InfoRow label="Fuso">
        <span className="font-mono text-[12px]">{config.timezone}</span>
      </InfoRow>
      <InfoRow label="Modelo">
        <span className="font-mono text-[12px]">{config.model ?? "—"}</span>
      </InfoRow>
      <InfoRow label="Temperatura">
        <span className="tabular-nums">
          {formatTemperature(config.temperature)}
        </span>
      </InfoRow>
      <InfoRow label="Máx. tokens">
        <span className="tabular-nums">
          {config.maxTokens === null
            ? "—"
            : config.maxTokens.toLocaleString("pt-BR")}
        </span>
      </InfoRow>
    </dl>
  );
}

function OverviewTab({ agent }: { agent: AgentDetail }) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="overflow-hidden rounded-lg border border-border bg-card">
        <header className="border-b border-border px-4 py-3">
          <h2 className="font-display text-xl leading-tight">Identidade</h2>
        </header>
        <dl>
          <InfoRow label="Descrição">
            {agent.description ?? "Sem descrição"}
          </InfoRow>
          <InfoRow label="Status">
            <AgentStatusBadge status={agent.status} />
          </InfoRow>
          <InfoRow label="ID">
            <span className="font-mono text-[12px] break-all">{agent.id}</span>
          </InfoRow>
          <InfoRow label="Criado em">
            <time dateTime={agent.createdAt}>
              {formatDateTime(agent.createdAt)}
            </time>
          </InfoRow>
          <InfoRow label="Atualizado em">
            <time dateTime={agent.updatedAt}>
              {formatDateTime(agent.updatedAt)}
            </time>
          </InfoRow>
        </dl>
      </section>

      <section className="overflow-hidden rounded-lg border border-border bg-card">
        <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <h2 className="font-display text-xl leading-tight">
            Configuração ativa
          </h2>
          <Button variant="ghost" size="sm" asChild>
            <Link to={`/agents/${agent.id}/configs/new`}>
              <Plus />
              Nova versão
            </Link>
          </Button>
        </header>
        {agent.activeConfig ? (
          getConfigValueRows(agent.activeConfig)
        ) : (
          <div className="p-4">
            <p className="text-[13px] text-muted-foreground">
              Sem configuração ativa para este agente.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

function AgentDetailSkeleton() {
  return (
    <div>
      <Skeleton className="h-3 w-16" />
      <Skeleton className="mt-4 h-10 w-72 max-w-full" />
      <Skeleton className="mt-2 h-3 w-96 max-w-full" />
      <Skeleton className="mt-5 h-px w-full" />
      <div className="mt-6 flex gap-4">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-6 w-24" />
        ))}
      </div>
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <Skeleton className="h-72 w-full rounded-lg" />
        <Skeleton className="h-72 w-full rounded-lg" />
      </div>
    </div>
  );
}

export function AgentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const query = useAgent(id);
  const [duplicateOpen, setDuplicateOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const activeTab = normalizeTab(searchParams.get("tab"));

  function setTab(tab: string) {
    const next = new URLSearchParams(searchParams);
    if (tab === "visao-geral") next.delete("tab");
    else next.set("tab", tab);
    setSearchParams(next, { replace: true });
  }

  function handleBack() {
    if (window.history.length > 1) void navigate(-1);
    else void navigate("/agents");
  }

  if (!id) {
    return (
      <NotFoundPage
        title="Agente não encontrado"
        description="O identificador do agente é inválido."
      />
    );
  }

  if (query.isPending) return <AgentDetailSkeleton />;

  if (query.isError) {
    if (isApiError(query.error) && query.error.status === 404) {
      return (
        <NotFoundPage
          title="Agente não encontrado"
          description="O agente pode ter sido excluído ou o endereço está incorreto."
        />
      );
    }

    return (
      <>
        <PageHeader title="Agente" />
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-8 text-center">
          <TriangleAlert
            className="mx-auto size-5 text-destructive"
            aria-hidden="true"
          />
          <p className="mt-3 text-[13px] text-muted-foreground" role="alert">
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
      </>
    );
  }

  const agent = query.data;
  if (!agent) {
    return (
      <NotFoundPage
        title="Agente não encontrado"
        description="O agente pode ter sido excluído ou o endereço está incorreto."
      />
    );
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={handleBack}
        className="-ml-2 mb-2 text-muted-foreground"
      >
        <ArrowLeft />
        Voltar
      </Button>

      <PageHeader
        title={agent.name}
        description={agent.description ?? "Sem descrição"}
        eyebrow={
          <div className="flex flex-wrap items-center gap-2">
            <AgentStatusBadge status={agent.status} />
            <span className="text-[11px] text-muted-foreground">
              atualizado{" "}
              <time
                dateTime={agent.updatedAt}
                title={formatDateTime(agent.updatedAt)}
              >
                {formatRelativeTime(agent.updatedAt)}
              </time>
            </span>
          </div>
        }
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to={`/agents/${agent.id}?tab=chat&start=1`}>
                <MessageSquare />
                Conversar
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to={`/agents/${agent.id}/edit`}>
                <Pencil />
                Editar
              </Link>
            </Button>
            <Button asChild>
              <Link to={`/agents/${agent.id}/configs/new`}>
                <Layers />
                Nova versão
              </Link>
            </Button>
            <AgentActionsMenu
              agent={agent}
              onEdit={() => navigate(`/agents/${agent.id}/edit`)}
              onNewVersion={() => navigate(`/agents/${agent.id}/configs/new`)}
              onDuplicate={() => setDuplicateOpen(true)}
              onDelete={() => setDeleteOpen(true)}
            />
          </>
        }
      />

      <Tabs
        value={activeTab}
        onValueChange={setTab}
        className="flex-1 h-full flex flex-col"
      >
        <TabsList
          variant="line"
          className="w-full justify-start gap-1 overflow-x-auto border-b border-border bg-transparent p-0"
        >
          <TabsTrigger
            value="visao-geral"
            className="h-10 flex-none px-3 after:bottom-[-1px] data-[state=active]:text-foreground data-[state=active]:after:bg-primary data-[state=active]:after:opacity-100"
          >
            Visão geral
          </TabsTrigger>
          <TabsTrigger
            value="instrucoes"
            className="h-10 flex-none px-3 after:bottom-[-1px] data-[state=active]:text-foreground data-[state=active]:after:bg-primary data-[state=active]:after:opacity-100"
          >
            Instruções
          </TabsTrigger>
          <TabsTrigger
            value="configuracao"
            className="h-10 flex-none px-3 after:bottom-[-1px] data-[state=active]:text-foreground data-[state=active]:after:bg-primary data-[state=active]:after:opacity-100"
          >
            Configuração
          </TabsTrigger>
          <TabsTrigger
            value="historico"
            className="h-10 flex-none px-3 after:bottom-[-1px] data-[state=active]:text-foreground data-[state=active]:after:bg-primary data-[state=active]:after:opacity-100"
          >
            Histórico
          </TabsTrigger>
          <TabsTrigger
            value="chat"
            className="h-10 flex-none px-3 after:bottom-[-1px] data-[state=active]:text-foreground data-[state=active]:after:bg-primary data-[state=active]:after:opacity-100"
          >
            Chat
          </TabsTrigger>
        </TabsList>

        <TabsContent
          value="visao-geral"
          className="animate-in pt-5 duration-100 fade-in-0"
        >
          <OverviewTab agent={agent} />
        </TabsContent>

        <TabsContent
          value="instrucoes"
          className="animate-in pt-5 duration-100 fade-in-0"
        >
          <section className="overflow-hidden rounded-lg border border-border bg-card">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
              <div>
                <h2 className="font-display text-xl leading-tight">
                  Instruções
                </h2>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {agent.instructions.length.toLocaleString("pt-BR")} caracteres
                </p>
              </div>
              <div className="flex gap-2">
                <CopyButton text={agent.instructions} />
                <Button variant="outline" size="sm" asChild>
                  <Link to={`/agents/${agent.id}/edit`}>
                    <Pencil />
                    Editar
                  </Link>
                </Button>
              </div>
            </header>
            <div className="max-h-[65vh] overflow-auto p-4">
              <p className="max-w-[72ch] text-[13px] leading-relaxed whitespace-pre-wrap break-words text-foreground">
                {agent.instructions}
              </p>
            </div>
          </section>
        </TabsContent>

        <TabsContent
          value="configuracao"
          className="animate-in pt-5 duration-100 fade-in-0"
        >
          {agent.activeConfig ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[12px] text-muted-foreground">
                  Configuração ativa é imutável. Alterações geram uma nova
                  versão.
                </p>
                <Button size="sm" asChild>
                  <Link to={`/agents/${agent.id}/configs/new`}>
                    <Plus />
                    Nova versão
                  </Link>
                </Button>
              </div>
              <AgentConfigSpec config={agent.activeConfig} detailed />
            </div>
          ) : (
            <Empty className="border border-dashed">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Layers aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>Sem configuração ativa</EmptyTitle>
                <EmptyDescription>
                  Crie a primeira versão para definir gatilho, modelo e
                  parâmetros.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button asChild>
                  <Link to={`/agents/${agent.id}/configs/new`}>
                    <Plus />
                    Criar primeira versão
                  </Link>
                </Button>
              </EmptyContent>
            </Empty>
          )}
        </TabsContent>

        <TabsContent
          value="historico"
          className="animate-in pt-5 duration-100 fade-in-0"
        >
          <AgentConfigHistory agentId={agent.id} />
        </TabsContent>

        <TabsContent
          value="chat"
          className="animate-in pt-5 duration-100 fade-in-0 flex-1 h-full flex flex-col"
        >
          <AgentChatPanel agent={agent} />
        </TabsContent>
      </Tabs>

      <DuplicateAgentDialog
        agentId={duplicateOpen ? agent.id : null}
        open={duplicateOpen}
        onOpenChange={setDuplicateOpen}
      />

      <DeleteAgentDialog
        agent={deleteOpen ? agent : null}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        onDeleted={() => navigate("/agents")}
      />
    </>
  );
}
