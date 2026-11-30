import { Cron } from "croner";
import { z } from "zod";
import type { AgentConfigInput, TriggerType } from "../api/types";
import { isValidTimezone } from "./timezone";

export const SETTINGS_MAX_BYTES = 16 * 1024;
export const DEFAULT_AGENT_MODEL = "llama3.2";

export interface AgentConfigFormValues {
  triggerType: TriggerType;
  cronExpression: string;
  timezone: string;
  model: string;
  temperature: string;
  maxTokens: string;
  requireApproval: boolean;
  settings: string;
}

export function settingsByteLength(value: string) {
  return new TextEncoder().encode(value).length;
}

export type SettingsParseResult =
  | { ok: true; value: Record<string, unknown> | null }
  | { ok: false; message: string };

export function parseSettings(raw: string): SettingsParseResult {
  const trimmed = raw.trim();

  if (!trimmed) return { ok: true, value: null };

  if (settingsByteLength(trimmed) > SETTINGS_MAX_BYTES) {
    return {
      ok: false,
      message: "O JSON de configurações deve ter no máximo 16 KB.",
    };
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return {
      ok: false,
      message: "JSON inválido. Revise a sintaxe antes de salvar.",
    };
  }

  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {
      ok: false,
      message: 'Use um objeto JSON, por exemplo { "topP": 0.9 }.',
    };
  }

  return { ok: true, value: parsed as Record<string, unknown> };
}

export function isValidCronExpression(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return false;

  const fields = trimmed.split(/\s+/);
  if (fields.length !== 5 && fields.length !== 6) return false;

  try {
    new Cron(trimmed, { paused: true });
    return true;
  } catch {
    return false;
  }
}

function parseOptionalNumber(value: string) {
  const normalized = value.trim().replace(",", ".");
  if (!normalized) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

const configFieldsSchema = z.object({
  triggerType: z.enum(["MANUAL", "CRON"]),
  cronExpression: z
    .string()
    .max(120, "A expressão cron deve ter até 120 caracteres."),
  timezone: z.string().trim().min(1, "Informe o fuso horário."),
  model: z.string().trim().max(120, "O modelo deve ter até 120 caracteres."),
  temperature: z.string(),
  maxTokens: z.string(),
  requireApproval: z.boolean(),
  settings: z.string(),
});

export const agentConfigFormSchema = configFieldsSchema.superRefine(
  (value, context) => {
    if (value.triggerType === "CRON") {
      if (!value.cronExpression.trim()) {
        context.addIssue({
          code: "custom",
          path: ["cronExpression"],
          message: "Informe a expressão cron.",
        });
      } else if (!isValidCronExpression(value.cronExpression)) {
        context.addIssue({
          code: "custom",
          path: ["cronExpression"],
          message: "Expressão cron inválida. Use 5 ou 6 campos.",
        });
      }
    } else if (value.cronExpression.trim()) {
      context.addIssue({
        code: "custom",
        path: ["cronExpression"],
        message: "Gatilho manual não usa expressão cron.",
      });
    }

    if (!isValidTimezone(value.timezone)) {
      context.addIssue({
        code: "custom",
        path: ["timezone"],
        message: "Informe um fuso horário IANA válido, como America/Sao_Paulo.",
      });
    }

    const temperature = parseOptionalNumber(value.temperature);
    if (
      temperature !== null &&
      (Number.isNaN(temperature) || temperature < 0 || temperature > 2)
    ) {
      context.addIssue({
        code: "custom",
        path: ["temperature"],
        message: "A temperatura deve estar entre 0 e 2.",
      });
    }

    const maxTokens = parseOptionalNumber(value.maxTokens);
    if (
      maxTokens !== null &&
      (Number.isNaN(maxTokens) ||
        !Number.isInteger(maxTokens) ||
        maxTokens < 1 ||
        maxTokens > 1_000_000)
    ) {
      context.addIssue({
        code: "custom",
        path: ["maxTokens"],
        message: "Informe um número inteiro entre 1 e 1.000.000.",
      });
    }

    const settings = parseSettings(value.settings);
    if (!settings.ok) {
      context.addIssue({
        code: "custom",
        path: ["settings"],
        message: settings.message,
      });
    }
  },
);

export const agentFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Informe o nome do agente.")
    .max(120, "O nome deve ter até 120 caracteres."),
  description: z
    .string()
    .max(2000, "A descrição deve ter até 2.000 caracteres."),
  instructions: z
    .string()
    .min(1, "Informe as instruções do agente.")
    .max(20_000, "As instruções devem ter até 20.000 caracteres."),
  status: z.enum(["ACTIVE", "INACTIVE"]),
});

export const agentCreateFormSchema = agentFormSchema.extend({
  configEnabled: z.boolean(),
  config: agentConfigFormSchema,
});

export type AgentEditFormValues = z.infer<typeof agentFormSchema>;
export type AgentCreateFormValues = z.infer<typeof agentCreateFormSchema>;

export function createEmptyConfigFormValues(): AgentConfigFormValues {
  return {
    triggerType: "MANUAL",
    cronExpression: "",
    timezone: "UTC",
    model: "",
    temperature: "",
    maxTokens: "",
    requireApproval: false,
    settings: "{}",
  };
}

export function createAgentFormDefaults(): AgentCreateFormValues {
  return {
    name: "",
    description: "",
    instructions: "",
    status: "ACTIVE",
    configEnabled: true,
    config: createEmptyConfigFormValues(),
  };
}

export function configToFormValues(
  config: {
    triggerType: TriggerType;
    cronExpression: string | null;
    timezone: string;
    model: string | null;
    temperature: number | null;
    maxTokens: number | null;
    requireApproval?: boolean;
    settings: Record<string, unknown> | null;
  } | null,
): AgentConfigFormValues {
  if (!config) return createEmptyConfigFormValues();

  return {
    triggerType: config.triggerType,
    cronExpression: config.cronExpression ?? "",
    timezone: config.timezone || "UTC",
    model: config.model ?? "",
    temperature:
      config.temperature === null
        ? ""
        : String(config.temperature).replace(".", ","),
    maxTokens: config.maxTokens === null ? "" : String(config.maxTokens),
    requireApproval: config.requireApproval ?? false,
    settings:
      config.settings === null
        ? "{}"
        : JSON.stringify(config.settings, null, 2),
  };
}

export function toAgentConfigInput(
  values: AgentConfigFormValues,
): AgentConfigInput {
  const settings = parseSettings(values.settings);
  const temperature = parseOptionalNumber(values.temperature);
  const maxTokens = parseOptionalNumber(values.maxTokens);

  return {
    triggerType: values.triggerType,
    cronExpression:
      values.triggerType === "CRON" && values.cronExpression.trim()
        ? values.cronExpression.trim()
        : null,
    timezone: values.timezone.trim() || "UTC",
    model: values.model.trim() || null,
    temperature:
      temperature === null || Number.isNaN(temperature) ? null : temperature,
    maxTokens: maxTokens === null || Number.isNaN(maxTokens) ? null : maxTokens,
    requireApproval: values.requireApproval,
    settings: settings.ok ? settings.value : null,
  };
}
