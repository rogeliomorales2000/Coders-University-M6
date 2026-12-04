import { apiRequest } from "@/lib/api-client";
import type { ApiKeyCreated, ApiKeyListResponse } from "./types";

export function listApiKeys(signal?: AbortSignal): Promise<ApiKeyListResponse> {
  return apiRequest<ApiKeyListResponse>("/api-keys", { signal });
}

export function createApiKey(name?: string | null): Promise<ApiKeyCreated> {
  return apiRequest<ApiKeyCreated>("/api-keys", {
    method: "POST",
    body: { name: name || undefined },
  });
}

export function revokeApiKey(id: string): Promise<void> {
  return apiRequest<void>(`/api-keys/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
