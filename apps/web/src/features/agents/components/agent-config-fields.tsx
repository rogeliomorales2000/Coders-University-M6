import { useState } from "react";
import type { FieldErrors } from "react-hook-form";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Switch } from "@/components/ui/switch";
import { formatBytes } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AgentConfigFormValues } from "../lib/agent-config-form-schema";
import {
  DEFAULT_AGENT_MODEL,
  SETTINGS_MAX_BYTES,
  settingsByteLength,
} from "../lib/agent-config-form-schema";
import { timezoneOptions } from "../lib/timezone";
import type { TriggerType } from "../api/types";
import { useOllamaModelsQuery } from "../api/models.queries";

interface AgentConfigFieldsProps {
  values: AgentConfigFormValues;
  errors?: FieldErrors<AgentConfigFormValues>;
  onChange: <K extends keyof AgentConfigFormValues>(
    field: K,
    value: AgentConfigFormValues[K],
  ) => void;
  idPrefix?: string;
}

export function AgentConfigFields({
  values,
  errors,
  onChange,
  idPrefix = "config",
}: AgentConfigFieldsProps) {
  const [timezoneOpen, setTimezoneOpen] = useState(false);
  const [modelOpen, setModelOpen] = useState(false);
  const settingsBytes = settingsByteLength(values.settings);
  const settingsOverLimit = settingsBytes > SETTINGS_MAX_BYTES;
  const modelsQuery = useOllamaModelsQuery();
  const availableModels = modelsQuery.data?.data ?? [];
  const modelValue = values.model || "__default__";

  function handleTriggerChange(next: string) {
    if (!next) return;
    const triggerType = next as TriggerType;
    onChange("triggerType", triggerType);
    if (triggerType === "MANUAL") onChange("cronExpression", "");
  }

  return (
    <FieldGroup className="gap-5">
      <Field data-invalid={errors?.triggerType ? "true" : undefined}>
        <FieldContent>
          <FieldLabel>Gatilho</FieldLabel>
          <FieldDescription>
            Manual executa sob demanda. Cron usa uma expressão de 5 ou 6 campos.
          </FieldDescription>
        </FieldContent>
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={values.triggerType}
          onValueChange={handleTriggerChange}
          aria-label="Tipo de gatilho"
        >
          <ToggleGroupItem value="MANUAL">Manual</ToggleGroupItem>
          <ToggleGroupItem value="CRON">Cron</ToggleGroupItem>
        </ToggleGroup>
        <FieldError errors={[errors?.triggerType]} />
      </Field>

      {values.triggerType === "CRON" ? (
        <Field data-invalid={errors?.cronExpression ? "true" : undefined}>
          <FieldLabel htmlFor={`${idPrefix}-cron`}>Expressão cron</FieldLabel>
          <Input
            id={`${idPrefix}-cron`}
            value={values.cronExpression}
            onChange={(event) => onChange("cronExpression", event.target.value)}
            placeholder="0 9 * * 1-5"
            className="font-mono"
            aria-invalid={Boolean(errors?.cronExpression)}
          />
          <FieldDescription>
            Exemplo: 0 9 * * 1-5 (dias úteis às 9h). O horário é interpretado no
            fuso abaixo.
          </FieldDescription>
          <FieldError errors={[errors?.cronExpression]} />
        </Field>
      ) : null}

      <Field orientation="horizontal">
        <FieldContent>
          <FieldLabel htmlFor={`${idPrefix}-require-approval`}>
            Exigir aprovação antes de executar ações
          </FieldLabel>
          <FieldDescription>
            Comandos no SO, tools MCP, buscas web e delegações só executam após
            sua aprovação. Vale para todas as conversas deste agente.
          </FieldDescription>
        </FieldContent>
        <Switch
          id={`${idPrefix}-require-approval`}
          checked={values.requireApproval}
          onCheckedChange={(checked) =>
            onChange("requireApproval", checked === true)
          }
          aria-label="Exigir aprovação antes de executar ações"
        />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field data-invalid={errors?.timezone ? "true" : undefined}>
          <FieldLabel htmlFor={`${idPrefix}-timezone`}>Fuso horário</FieldLabel>
          <Select
            value={values.timezone}
            onValueChange={(value) => onChange("timezone", value)}
            open={timezoneOpen}
            onOpenChange={setTimezoneOpen}
          >
            <SelectTrigger
              id={`${idPrefix}-timezone`}
              className="w-full"
              aria-invalid={Boolean(errors?.timezone)}
            >
              <SelectValue placeholder="Selecione o fuso" />
            </SelectTrigger>
            {timezoneOpen ? (
              <SelectContent className="max-h-72">
                {timezoneOptions.map((timezone) => (
                  <SelectItem key={timezone} value={timezone}>
                    {timezone}
                  </SelectItem>
                ))}
              </SelectContent>
            ) : null}
          </Select>
          <FieldError errors={[errors?.timezone]} />
        </Field>

        <Field data-invalid={errors?.model ? "true" : undefined}>
          <FieldLabel htmlFor={`${idPrefix}-model`}>Modelo</FieldLabel>
          <Select
            value={modelValue}
            onValueChange={(value) =>
              onChange("model", value === "__default__" ? "" : value)
            }
            open={modelOpen}
            onOpenChange={setModelOpen}
          >
            <SelectTrigger
              id={`${idPrefix}-model`}
              className="w-full font-mono"
              aria-invalid={Boolean(errors?.model)}
            >
              <SelectValue placeholder="Selecione o modelo" />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              <SelectItem value="__default__">
                Padrão do sistema ({DEFAULT_AGENT_MODEL})
              </SelectItem>
              {values.model &&
              !availableModels.includes(values.model) &&
              values.model !== "" ? (
                <SelectItem value={values.model}>{values.model}</SelectItem>
              ) : null}
              {availableModels.map((m) => (
                <SelectItem key={m} value={m}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldDescription>
            Modelos disponíveis no Ollama. Use "Padrão do sistema" para{" "}
            {DEFAULT_AGENT_MODEL}.
          </FieldDescription>
          <FieldError errors={[errors?.model]} />
        </Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field data-invalid={errors?.temperature ? "true" : undefined}>
          <FieldLabel htmlFor={`${idPrefix}-temperature`}>
            Temperatura
          </FieldLabel>
          <Input
            id={`${idPrefix}-temperature`}
            value={values.temperature}
            onChange={(event) => onChange("temperature", event.target.value)}
            placeholder="0,2"
            inputMode="decimal"
            aria-invalid={Boolean(errors?.temperature)}
          />
          <FieldDescription>Entre 0 e 2. Opcional.</FieldDescription>
          <FieldError errors={[errors?.temperature]} />
        </Field>

        <Field data-invalid={errors?.maxTokens ? "true" : undefined}>
          <FieldLabel htmlFor={`${idPrefix}-max-tokens`}>
            Máximo de tokens
          </FieldLabel>
          <Input
            id={`${idPrefix}-max-tokens`}
            value={values.maxTokens}
            onChange={(event) => onChange("maxTokens", event.target.value)}
            placeholder="2000"
            inputMode="numeric"
            aria-invalid={Boolean(errors?.maxTokens)}
          />
          <FieldDescription>Inteiro entre 1 e 1.000.000.</FieldDescription>
          <FieldError errors={[errors?.maxTokens]} />
        </Field>
      </div>

      <Field data-invalid={errors?.settings ? "true" : undefined}>
        <div className="flex items-end justify-between gap-3">
          <div>
            <Label htmlFor={`${idPrefix}-settings`}>Settings (JSON)</Label>
            <FieldDescription>
              Objeto JSON enviado ao provedor. Deixe vazio para não enviar.
            </FieldDescription>
          </div>
          <span
            className={cn(
              "shrink-0 font-mono text-[11px] tabular-nums",
              settingsOverLimit ? "text-destructive" : "text-muted-foreground",
            )}
            aria-live="polite"
          >
            {formatBytes(settingsBytes)} / 16 KB
          </span>
        </div>
        <Textarea
          id={`${idPrefix}-settings`}
          value={values.settings}
          onChange={(event) => onChange("settings", event.target.value)}
          placeholder={'{\n  "topP": 0.9\n}'}
          className="min-h-32 font-mono text-[12px]"
          aria-invalid={Boolean(errors?.settings) || settingsOverLimit}
          spellCheck={false}
        />
        <FieldError errors={[errors?.settings]} />
      </Field>
    </FieldGroup>
  );
}
