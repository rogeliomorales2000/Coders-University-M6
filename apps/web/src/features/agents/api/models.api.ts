import { apiRequest } from "@/lib/api-client";

export type ModelsResponse = { data: string[] };

export function listModels(signal?: AbortSignal): Promise<ModelsResponse> {
  return apiRequest<ModelsResponse>("/models", { signal });
}
