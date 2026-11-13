import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormActionBar } from "@/components/app-shell/form-action-bar";
import type { AgentDetail } from "../api/types";
import { useCreateAgentConfig } from "../api/agents.queries";
import {
  agentConfigFormSchema,
  configToFormValues,
  toAgentConfigInput,
  type AgentConfigFormValues,
} from "../lib/agent-config-form-schema";
import { mapApiError } from "../lib/error-mapping";
import { AgentConfigFields } from "./agent-config-fields";

interface AgentConfigFormProps {
  agent: AgentDetail;
}

export function AgentConfigForm({ agent }: AgentConfigFormProps) {
  const navigate = useNavigate();
  const createConfig = useCreateAgentConfig();
  const activeConfig = agent.activeConfig;

  const form = useForm<AgentConfigFormValues>({
    resolver: zodResolver(agentConfigFormSchema),
    defaultValues: configToFormValues(activeConfig),
  });

  const values = form.watch();

  function updateField<K extends keyof AgentConfigFormValues>(
    field: K,
    value: AgentConfigFormValues[K],
  ) {
    form.setValue(field, value as never, {
      shouldDirty: true,
      shouldValidate: true,
    });
  }

  function showApiError(error: unknown) {
    const mapped = mapApiError(error, "");
    for (const [field, message] of Object.entries(mapped.fieldErrors)) {
      form.setError(field as keyof AgentConfigFormValues, { message });
    }
    if (mapped.formError) toast.error(mapped.formError);
  }

  async function onSubmit(formValues: AgentConfigFormValues) {
    try {
      const config = await createConfig.mutateAsync({
        id: agent.id,
        input: toAgentConfigInput(formValues),
      });
      toast.success(`Versão ${config.version} criada e ativada.`);
      void navigate(`/agents/${agent.id}?tab=configuracao`);
    } catch (error) {
      showApiError(error);
    }
  }

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(onSubmit)}
      className="space-y-5"
    >
      <div className="rounded-md border border-info/30 bg-info/10 px-3 py-2.5 text-[12px] text-info">
        {activeConfig
          ? `A versão v${activeConfig.version} permanece no histórico. A nova versão será ativada automaticamente.`
          : "Este agente ainda não tem configuração ativa. A versão criada será a v1."}
      </div>

      <section className="rounded-lg border border-border bg-card p-4 sm:p-5">
        <h2 className="font-display text-xl leading-tight">
          Parâmetros da configuração
        </h2>
        <p className="mt-1 mb-5 text-[12px] text-muted-foreground">
          A versão ativa é imutável. Salvar cria uma nova versão no histórico.
        </p>

        <AgentConfigFields
          values={values}
          errors={form.formState.errors}
          onChange={updateField}
          idPrefix="version-config"
        />
      </section>

      <FormActionBar>
        <Button type="button" variant="outline" asChild>
          <Link to={`/agents/${agent.id}`}>Cancelar</Link>
        </Button>
        <Button type="submit" disabled={createConfig.isPending}>
          {createConfig.isPending ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : null}
          {activeConfig
            ? `Criar versão ${activeConfig.version + 1}`
            : "Criar primeira versão"}
        </Button>
      </FormActionBar>
    </form>
  );
}
