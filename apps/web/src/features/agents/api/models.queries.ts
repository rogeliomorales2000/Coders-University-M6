import { useQuery } from "@tanstack/react-query";
import { listModels } from "./models.api";

export const modelsQueryKey = ["models", "ollama"] as const;

export function useOllamaModelsQuery(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: modelsQueryKey,
    queryFn: ({ signal }) => listModels(signal),
    enabled: options?.enabled ?? true,
    staleTime: 30_000,
    retry: 1,
  });
}
