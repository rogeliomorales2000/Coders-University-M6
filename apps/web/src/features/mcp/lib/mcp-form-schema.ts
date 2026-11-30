import { z } from "zod";
import type {
  CreateMcpServerInput,
  McpCredentialsInput,
  McpServer,
  UpdateMcpServerInput,
} from "../api/types";

export const MASKED_CREDENTIAL = "****";

export const mcpFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Informe o nome do servidor MCP.")
    .max(120, "O nome deve ter até 120 caracteres."),
  description: z
    .string()
    .trim()
    .max(500, "A descrição deve ter até 500 caracteres."),
  transport: z.enum(["SSE", "STREAMABLE_HTTP"], {
    error: "Informe um transporte válido.",
  }),
  url: z
    .url("Informe uma URL válida.")
    .refine(
      (value) => ["http:", "https:"].includes(new URL(value).protocol),
      "Use uma URL http(s) válida.",
    ),
  authorizationToken: z.string().trim().max(4096),
  headersJson: z
    .string()
    .max(4096, "Os cabeçalhos devem ter até 4.096 caracteres.")
    .refine((value) => {
      try {
        parseHeaders(value);
        return true;
      } catch {
        return false;
      }
    }, "Informe um objeto JSON válido com valores em texto."),
});

export type McpFormValues = z.infer<typeof mcpFormSchema>;

export function parseHeaders(raw: string): Record<string, string> | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const parsed: unknown = JSON.parse(trimmed);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Cabeçalhos inválidos.");
  }

  for (const value of Object.values(parsed)) {
    if (typeof value !== "string") {
      throw new Error("Cabeçalhos inválidos.");
    }
  }

  return parsed as Record<string, string>;
}

export function createMcpFormDefaults(): McpFormValues {
  return {
    name: "",
    description: "",
    transport: "STREAMABLE_HTTP",
    url: "",
    authorizationToken: "",
    headersJson: "",
  };
}

export function mcpServerToFormValues(server: McpServer): McpFormValues {
  return {
    name: server.name,
    description: server.description ?? "",
    transport: server.transport,
    url: server.url,
    authorizationToken: server.hasCredentials ? MASKED_CREDENTIAL : "",
    headersJson: "",
  };
}

function buildCredentials(values: McpFormValues): McpCredentialsInput | null {
  const headers = parseHeaders(values.headersJson);
  const token = values.authorizationToken.trim();

  if (!token && !headers) return null;

  return {
    authorizationToken: token || null,
    headers,
  };
}

export function toCreateMcpInput(values: McpFormValues): CreateMcpServerInput {
  return {
    name: values.name,
    description: values.description || null,
    transport: values.transport,
    url: values.url,
    credentials: buildCredentials(values),
  };
}

export function toUpdateMcpInput(
  values: McpFormValues,
  server: McpServer,
): UpdateMcpServerInput {
  const headers = parseHeaders(values.headersJson);
  const token = values.authorizationToken.trim();
  const credentials =
    server.hasCredentials && token === MASKED_CREDENTIAL && !headers
      ? MASKED_CREDENTIAL
      : buildCredentials(values);

  return {
    name: values.name,
    description: values.description || null,
    transport: values.transport,
    url: values.url,
    credentials,
  };
}
