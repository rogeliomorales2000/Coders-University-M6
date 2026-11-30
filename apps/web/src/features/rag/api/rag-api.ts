import type {
  RagDocumentSummary,
  RagIngestFilesResult,
  RagIngestTextInput,
  RagIngestTextResult,
} from "./types";

const API_BASE = "/api";

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = "Erro na requisição.";
    try {
      const data = await res.json();
      if (Array.isArray(data?.message)) message = data.message.join(", ");
      else if (typeof data?.message === "string") message = data.message;
    } catch {
      // ignore
    }
    throw new Error(message);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export async function ingestRagText(
  input: RagIngestTextInput,
): Promise<RagIngestTextResult> {
  const res = await fetch(`${API_BASE}/rag/ingest/text`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return handleResponse<RagIngestTextResult>(res);
}

export async function ingestRagFiles(
  files: File[],
): Promise<RagIngestFilesResult> {
  const fd = new FormData();
  files.forEach((f) => fd.append("files", f));
  const res = await fetch(`${API_BASE}/rag/ingest/files`, {
    method: "POST",
    body: fd,
  });
  return handleResponse<RagIngestFilesResult>(res);
}

export async function listRagDocuments(
  limit = 20,
): Promise<{ data: RagDocumentSummary[] }> {
  const res = await fetch(`${API_BASE}/rag/documents?limit=${limit}`);
  return handleResponse<{ data: RagDocumentSummary[] }>(res);
}
