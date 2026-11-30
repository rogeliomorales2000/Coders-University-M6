import { isApiError } from "@/lib/api-client";
import { commonCopy } from "@/lib/copy";

export function apiErrorMessage(error: unknown) {
  if (!isApiError(error)) return commonCopy.unexpectedError;
  const details = error.details.length > 0 ? error.details : [error.message];
  return details.filter(Boolean).join(" ") || commonCopy.unexpectedError;
}

export function mcpFieldErrors(error: unknown): Record<string, string> {
  if (!isApiError(error)) return {};

  const fieldErrors: Record<string, string> = {};
  const messages = error.details.length > 0 ? error.details : [error.message];

  for (const message of messages) {
    const normalized = message
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

    if (error.status === 409 && /nome|name/.test(normalized)) {
      fieldErrors.name ??= message;
    } else if (/url|endereco/.test(normalized)) {
      fieldErrors.url ??= message;
    }
  }

  return fieldErrors;
}
