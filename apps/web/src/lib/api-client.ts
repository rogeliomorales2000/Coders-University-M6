import { apiBaseUrl } from "./env";

export interface ApiErrorBody {
  statusCode: number;
  message: string | string[];
  error: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly details: string[];

  constructor(status: number, message: string, details: string[] = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.statusCode === "number" &&
    (typeof candidate.message === "string" || Array.isArray(candidate.message))
  );
}

export function resolveApiUrl(path: string) {
  if (/^[a-z][a-z\d+\-.]*:\/\//i.test(path)) return path;

  const base = `${apiBaseUrl}${path.startsWith("/") ? path : `/${path}`}`;

  if (typeof window !== "undefined" && window.location?.origin) {
    return new URL(base, window.location.origin).toString();
  }

  return base;
}

function errorDetails(body: unknown): string[] {
  if (!isApiErrorBody(body)) return [];

  if (Array.isArray(body.message)) {
    return body.message.filter(
      (item): item is string => typeof item === "string" && item.length > 0,
    );
  }

  return body.message ? [body.message] : [];
}

export async function apiErrorFromResponse(
  response: Response,
): Promise<ApiError> {
  const text = await response.text();
  let parsed: unknown = null;

  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  const details = errorDetails(parsed);
  const message =
    details[0] ??
    (typeof parsed === "string" && parsed.trim()
      ? parsed
      : "Não foi possível concluir a solicitação.");

  if (response.status === 401 && typeof window !== "undefined") {
    const current = window.location.pathname;
    if (current !== "/login" && current !== "/register") {
      window.location.href = "/login";
    }
  }

  return new ApiError(response.status, message, details);
}

export interface ApiRequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
}

export async function apiRequest<T>(
  path: string,
  { body, headers: rawHeaders, ...options }: ApiRequestOptions = {},
): Promise<T> {
  const headers = new Headers(rawHeaders);
  headers.set("accept", "application/json");

  if (body !== undefined && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }

  const response = await fetch(resolveApiUrl(path), {
    ...options,
    headers,
    credentials: "include",
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (response.status === 204) {
    return undefined as T;
  }

  if (!response.ok) {
    throw await apiErrorFromResponse(response);
  }

  const text = await response.text();
  let parsed: unknown = null;

  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  return parsed as T;
}
