import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createApiKey, listApiKeys, revokeApiKey } from "./api-keys.api";

export const apiKeysQueryKeys = {
  all: ["api-keys"] as const,
  list: () => [...apiKeysQueryKeys.all, "list"] as const,
};

export function useApiKeysQuery() {
  return useQuery({
    queryKey: apiKeysQueryKeys.list(),
    queryFn: ({ signal }) => listApiKeys(signal),
  });
}

export function useCreateApiKeyMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name?: string | null) => createApiKey(name),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: apiKeysQueryKeys.all });
    },
  });
}

export function useRevokeApiKeyMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => revokeApiKey(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: apiKeysQueryKeys.all });
    },
  });
}
