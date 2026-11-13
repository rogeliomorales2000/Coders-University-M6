import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useBlocker } from "react-router";
import { Link } from "react-router";
import { ChevronDown, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { FormActionBar } from "@/components/app-shell/form-action-bar";
import type { AgentDetail, AgentStatus, UpdateAgentInput } from "../api/types";
import { useCreateAgent, useUpdateAgent } from "../api/agents.queries";
import {
  agentCreateFormSchema,
  createAgentFormDefaults,
  createEmptyConfigFormValues,
  toAgentConfigInput,
  type AgentConfigFormValues,
  type AgentCreateFormValues,
} from "../lib/agent-config-form-schema";
import { mapApiError } from "../lib/error-mapping";
import { AgentConfigFields } from "./agent-config-fields";

interface AgentFormProps {
  mode: "create" | "edit";
  agent?: AgentDetail;
  onSuccess: (agent: AgentDetail) => void;
}

function sectionTitle(title: string, description: string) {
  return (
    <div>
      <h2 className="font-display text-xl leading-tight text-foreground">
        {title}
      </h2>
      <p className="mt-1 text-[12px] text-muted-foreground">{description}</p>
    </div>
  );
}

export function AgentForm({ mode, agent, onSuccess }: AgentFormProps) {
  const createAgent = useCreateAgent();
  const updateAgent = useUpdateAgent();
  const [saved, setSaved] = useState(false);

  const defaults: AgentCreateFormValues =
    mode === "edit" && agent
      ? {
          ...createAgentFormDefaults(),
          name: agent.name,
          description: agent.description ?? "",
          instructions: agent.instructions,
          status: agent.status,
          configEnabled: false,
        }
      : createAgentFormDefaults();

  const form = useForm<AgentCreateFormValues>({
    resolver: zodResolver(agentCreateFormSchema),
    defaultValues: defaults,
  });

  const configEnabled = form.watch("configEnabled");
  const configValues = form.watch("config");
  const instructions = form.watch("instructions");
  const description = form.watch("description");
  const mutationPending = createAgent.isPending || updateAgent.isPending;

  const blocker = useBlocker(
    mode === "edit" && form.formState.isDirty && !saved,
  );

  useEffect(() => {
    if (blocker.state !== "blocked") return;

    const leave = window.confirm(
      "Você tem alterações não salvas. Deseja sair e descartá-las?",
    );

    if (leave) blocker.proceed();
    else blocker.reset();
  }, [blocker]);

  function updateConfig<K extends keyof AgentConfigFormValues>(
    field: K,
    value: AgentConfigFormValues[K],
  ) {
    form.setValue(
      "config",
      { ...form.getValues("config"), [field]: value },
      { shouldDirty: true, shouldValidate: true },
    );
  }

  function handleConfigToggle(checked: boolean) {
    form.setValue("configEnabled", checked, { shouldDirty: true });
    if (!checked) {
      form.setValue("config", createEmptyConfigFormValues());
      form.clearErrors("config");
    }
  }

  function showApiError(error: unknown) {
    const mapped = mapApiError(error, "config.");
    for (const [field, message] of Object.entries(mapped.fieldErrors)) {
      form.setError(field as keyof AgentCreateFormValues, { message });
    }
    if (mapped.formError) toast.error(mapped.formError);
  }

  async function onSubmit(values: AgentCreateFormValues) {
    setSaved(false);

    if (mode === "create") {
      try {
        const created = await createAgent.mutateAsync({
          name: values.name.trim(),
          description: values.description.trim() || null,
          instructions: values.instructions,
          status: values.status,
          config: values.configEnabled
            ? toAgentConfigInput(values.config)
            : undefined,
        });

        setSaved(true);
        toast.success("Agente criado.");
        onSuccess(created);
      } catch (error) {
        showApiError(error);
      }
      return;
    }

    if (!agent) return;

    const payload: UpdateAgentInput = {};
    const name = values.name.trim();
    const normalizedDescription = values.description.trim() || null;

    if (name !== agent.name) payload.name = name;
    if (normalizedDescription !== agent.description) {
      payload.description = normalizedDescription;
    }
    if (values.instructions !== agent.instructions) {
      payload.instructions = values.instructions;
    }
    if (values.status !== agent.status) payload.status = values.status;

    if (Object.keys(payload).length === 0) {
      toast.info("Nenhuma alteração para salvar.");
      return;
    }

    try {
      const updated = await updateAgent.mutateAsync({
        id: agent.id,
        input: payload,
      });
      setSaved(true);
      toast.success("Alterações salvas.");
      onSuccess(updated);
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
      <section className="space-y-5 rounded-lg border border-border bg-card p-4 sm:p-5">
        {sectionTitle(
          "Dados do agente",
          "Nome, descrição e instruções. Esses dados não são versionados.",
        )}

        <FieldGroup className="gap-5">
          <Field data-invalid={form.formState.errors.name ? "true" : undefined}>
            <FieldLabel htmlFor="agent-name">Nome</FieldLabel>
            <Input
              id="agent-name"
              placeholder="Ex.: Triagem de suporte"
              aria-invalid={Boolean(form.formState.errors.name)}
              {...form.register("name")}
            />
            <FieldError errors={[form.formState.errors.name]} />
          </Field>

          <Field
            data-invalid={
              form.formState.errors.description ? "true" : undefined
            }
          >
            <div className="flex items-end justify-between gap-2">
              <FieldLabel htmlFor="agent-description">Descrição</FieldLabel>
              <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                {description.length} / 2.000
              </span>
            </div>
            <Textarea
              id="agent-description"
              placeholder="O que este agente faz e quando deve ser usado?"
              className="min-h-20"
              aria-invalid={Boolean(form.formState.errors.description)}
              {...form.register("description")}
            />
            <FieldError errors={[form.formState.errors.description]} />
          </Field>

          <Field
            data-invalid={
              form.formState.errors.instructions ? "true" : undefined
            }
          >
            <div className="flex items-end justify-between gap-2">
              <FieldLabel htmlFor="agent-instructions">Instruções</FieldLabel>
              <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                {instructions.length} / 20.000
              </span>
            </div>
            <Textarea
              id="agent-instructions"
              placeholder="Descreva o papel, o tom e os limites do agente."
              className="min-h-56 text-[13px] leading-relaxed"
              aria-invalid={Boolean(form.formState.errors.instructions)}
              {...form.register("instructions")}
            />
            <FieldDescription>
              Texto puro. O conteúdo é enviado como system prompt.
            </FieldDescription>
            <FieldError errors={[form.formState.errors.instructions]} />
          </Field>
        </FieldGroup>

        <Collapsible>
          <CollapsibleTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="-ml-2 text-muted-foreground"
            >
              <ChevronDown />
              Opções avançadas
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="pt-3">
            <Field>
              <FieldLabel>Status inicial</FieldLabel>
              <ToggleGroup
                type="single"
                variant="outline"
                size="sm"
                value={form.watch("status")}
                onValueChange={(value) => {
                  if (value) {
                    form.setValue("status", value as AgentStatus, {
                      shouldDirty: true,
                    });
                  }
                }}
                aria-label="Status do agente"
              >
                <ToggleGroupItem value="ACTIVE">Ativo</ToggleGroupItem>
                <ToggleGroupItem value="INACTIVE">Inativo</ToggleGroupItem>
              </ToggleGroup>
              <FieldDescription>
                Agentes inativos não executam, mas mantêm configuração e
                histórico.
              </FieldDescription>
            </Field>
          </CollapsibleContent>
        </Collapsible>
      </section>

      {mode === "create" ? (
        <section className="space-y-4 rounded-lg border border-border bg-card p-4 sm:p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              {sectionTitle(
                "Configuração inicial",
                "Opcional. Sem configuração, a API cria uma versão manual em UTC.",
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Switch
                id="config-enabled"
                checked={configEnabled}
                onCheckedChange={handleConfigToggle}
              />
              <Label htmlFor="config-enabled" className="text-[12px]">
                Incluir
              </Label>
            </div>
          </div>

          {configEnabled ? (
            <AgentConfigFields
              values={configValues}
              errors={form.formState.errors.config}
              onChange={updateConfig}
              idPrefix="create-config"
            />
          ) : (
            <p className="rounded-md border border-dashed border-border px-3 py-4 text-[12px] text-muted-foreground">
              A configuração inicial fica como gatilho manual, fuso UTC e sem
              modelo. Você pode criar uma nova versão depois.
            </p>
          )}
        </section>
      ) : (
        <section className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <h2 className="font-display text-lg leading-tight">
              Configuração versionada
            </h2>
            <p className="mt-1 text-[12px] text-muted-foreground">
              A configuração ativa é imutável. Para alterar parâmetros, crie uma
              nova versão.
            </p>
          </div>
          {agent?.activeConfig ? (
            <Button type="button" variant="outline" size="sm" asChild>
              <Link to={`/agents/${agent.id}/configs/new`}>
                <Plus />
                Criar versão a partir da v{agent.activeConfig.version}
              </Link>
            </Button>
          ) : null}
        </section>
      )}

      <FormActionBar>
        <Button type="button" variant="outline" asChild>
          <Link
            to={mode === "edit" && agent ? `/agents/${agent.id}` : "/agents"}
          >
            Cancelar
          </Link>
        </Button>
        <Button type="submit" disabled={mutationPending}>
          {mutationPending ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : null}
          {mode === "create" ? "Criar agente" : "Salvar alterações"}
        </Button>
      </FormActionBar>
    </form>
  );
}
