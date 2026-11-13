import { ArrowLeft, RefreshCw, TriangleAlert } from "lucide-react";
import { useNavigate, useParams } from "react-router";
import { PageHeader } from "@/components/app-shell/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { isApiError } from "@/lib/api-client";
import { useAgent } from "@/features/agents/api/agents.queries";
import { AgentStatusBadge } from "@/features/agents/components/agent-status-badge";
import { AgentForm } from "@/features/agents/components/agent-form";
import { apiErrorMessage } from "@/features/agents/lib/error-mapping";
import { NotFoundPage } from "./not-found-page";

function EditPageSkeleton() {
  return (
    <div>
      <Skeleton className="h-3 w-16" />
      <Skeleton className="mt-4 h-10 w-64 max-w-full" />
      <Skeleton className="mt-2 h-3 w-96 max-w-full" />
      <Skeleton className="mt-5 h-px w-full" />
      <Skeleton className="mt-6 h-[520px] w-full rounded-lg" />
    </div>
  );
}

export function AgentEditPage() {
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

  if (query.isPending) return <EditPageSkeleton />;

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
        <PageHeader title="Editar agente" />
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
        title="Editar agente"
        description={agent.name}
        eyebrow={<AgentStatusBadge status={agent.status} />}
      />

      <AgentForm
        mode="edit"
        agent={agent}
        onSuccess={(updated) => navigate(`/agents/${updated.id}`)}
      />
    </>
  );
}
