import { useNavigate } from "react-router";
import { PageHeader } from "@/components/app-shell/page-header";
import { AgentForm } from "@/features/agents/components/agent-form";
import type { AgentDetail } from "@/features/agents/api/types";

export function AgentCreatePage() {
  const navigate = useNavigate();

  function handleSuccess(agent: AgentDetail) {
    void navigate(`/agents/${agent.id}`, { replace: true });
  }

  return (
    <>
      <PageHeader
        title="Novo agente"
        description="Defina identidade, instruções e, se quiser, a configuração inicial. Você pode versionar parâmetros depois."
      />
      <AgentForm mode="create" onSuccess={handleSuccess} />
    </>
  );
}
