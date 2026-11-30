import { useMutation } from "@tanstack/react-query";
import { ingestRagText } from "../api/rag-api";
import type { RagIngestTextInput } from "../api/types";

export function useRagIngestText() {
  return useMutation({
    mutationFn: (input: RagIngestTextInput) => ingestRagText(input),
  });
}
