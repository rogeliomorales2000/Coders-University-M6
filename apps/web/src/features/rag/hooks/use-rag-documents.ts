import { useQuery } from "@tanstack/react-query";
import { listRagDocuments } from "../api/rag-api";

export function useRagDocuments(limit = 20) {
  return useQuery({
    queryKey: ["rag", "documents", limit],
    queryFn: () => listRagDocuments(limit),
  });
}
