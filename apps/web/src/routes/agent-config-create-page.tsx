import { ArrowLeft, RefreshCw, TriangleAlert } from "lucide-react";
import { useNavigate, useParams } from "react-router";
import { PageHeader } from "@/components/app-shell/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { isApiError } from "@/lib/api-client";
import { useAgent } from "@/features/agents/api/agents.queries";
import { AgentConfigForm } from "@/features/agents/components/agent-config-form";
import { AgentTriggerBadge } from "@/features/agents/components/agent-trigger-badge";
import { apiErrorMessage } from "@/features/agents/lib/error-mapping";
import { NotFoundPage } from "./not-found-page";

function ConfigPageSkeleton() {
  return (
    <div>
      <Skeleton className="h-3 w-16" />
      <Skeleton className="mt-4 h-10 w-80 max-w-full" />
      <Skeleton className="mt-2 h-3 w-96 max-w-full" />
      <Skeleton className="mt-5 h-px w-full" />
      <Skeleton className="mt-6 h-8 w-full rounded-md" />
      <Skeleton className="mt-4 h-[460px] w-full rounded-lg" />
    </div>
  );
}

export function AgentConfigCreatePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const query = useAgent(id);

  function handleBack() {
    if (window.history.length > 1) void navigate(-1);
    else void navigate(id ? `/agents/${id}` : "/agents");
  }

  if (!id) {
    return (
      <NotFoundPage
        title="Agente não encontrado"
        description="O identificador do agente é inválido."
      />
    );
  }

  if (query.isPending) return <ConfigPageSkeleton />;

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
        <PageHeader title="Nova versão de configuração" />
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
        title="Nova versão de configuração"
        description={`Agente ${agent.name}. A versão ativa permanece no histórico.`}
        eyebrow={
          agent.activeConfig ? (
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] text-muted-foreground">
                versão ativa v{agent.activeConfig.version}
              </span>
              <AgentTriggerBadge
                triggerType={agent.activeConfig.triggerType}
                cronExpression={agent.activeConfig.cronExpression}
                showCron
              />
            </span>
          ) : (
            <span className="font-mono text-[11px] text-muted-foreground">
              sem configuração ativa
            </span>
          )
        }
      />

      <AgentConfigForm agent={agent} />
    </>
  );
}
