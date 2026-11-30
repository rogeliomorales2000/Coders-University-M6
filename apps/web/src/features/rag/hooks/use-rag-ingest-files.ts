import { useMutation } from "@tanstack/react-query";
import { ingestRagFiles } from "../api/rag-api";

export function useRagIngestFiles() {
  return useMutation({
    mutationFn: (files: File[]) => ingestRagFiles(files),
  });
}
