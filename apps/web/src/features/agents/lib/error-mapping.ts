import { ApiError, isApiError } from "@/lib/api-client";
import { commonCopy } from "@/lib/copy";

const FIELD_ALIASES: Record<string, string[]> = {
  name: ["name", "nome"],
  description: ["description", "descricao", "descrição"],
  instructions: ["instructions", "instrucoes", "instruções"],
  status: ["status"],
  "config.triggerType": ["triggertype", "trigger type", "gatilho"],
  "config.cronExpression": ["cronexpression", "cron_expression", "cron"],
  "config.timezone": ["timezone", "fuso"],
  "config.model": ["model", "modelo"],
  "config.temperature": ["temperature", "temperatura"],
  "config.maxTokens": ["maxtokens", "max_tokens", "tokens"],
  "config.settings": ["settings", "configurações", "configuracoes"],
};

export interface MappedApiError {
  fieldErrors: Record<string, string>;
  formError: string | null;
}

function normalize(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function messageFor(error: ApiError) {
  const details = error.details.length > 0 ? error.details : [error.message];
  return details.filter(Boolean).join(" ") || commonCopy.unexpectedError;
}

export function mapApiError(
  error: unknown,
  configPrefix: "config." | "" = "config.",
): MappedApiError {
  if (!isApiError(error)) {
    return { fieldErrors: {}, formError: commonCopy.unexpectedError };
  }

  const messages =
    error.details.length > 0
      ? error.details
      : error.message
        ? [error.message]
        : [];

  if (messages.length === 0) {
    return { fieldErrors: {}, formError: messageFor(error) };
  }

  const fieldErrors: Record<string, string> = {};
  const unmapped: string[] = [];

  for (const message of messages) {
    const normalizedMessage = normalize(message);
    let mappedField: string | null = null;

    if (error.status === 409 && /nome|name/.test(normalizedMessage)) {
      mappedField = "name";
    } else {
      for (const [field, aliases] of Object.entries(FIELD_ALIASES)) {
        if (!aliases.some((alias) => normalizedMessage.includes(alias))) {
          continue;
        }

        mappedField = field.startsWith("config.")
          ? `${configPrefix}${field.slice("config.".length)}`
          : field;
        break;
      }
    }

    if (mappedField) {
      fieldErrors[mappedField] ??= message;
    } else {
      unmapped.push(message);
    }
  }

  return {
    fieldErrors,
    formError: unmapped.length > 0 ? unmapped.join(" ") : null,
  };
}

export function apiErrorMessage(error: unknown) {
  if (!isApiError(error)) return commonCopy.unexpectedError;
  return messageFor(error);
}
