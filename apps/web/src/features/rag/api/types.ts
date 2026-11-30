export type RagDocumentStatus =
  "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";

export interface RagIngestTextInput {
  text: string;
  title?: string;
}

export interface RagIngestTextResult {
  documentId: string;
  status: RagDocumentStatus;
  chunksCount: number;
  errorMessage?: string;
}

export interface RagIngestFileResultItem {
  filename: string;
  documentId?: string;
  status: "COMPLETED" | "FAILED";
  chunksCount?: number;
  errorMessage?: string;
}

export interface RagIngestFilesResult {
  results: RagIngestFileResultItem[];
}

export interface RagDocumentSummary {
  id: string;
  sourceType: "TEXT" | "FILE";
  title: string | null;
  filename: string | null;
  status: RagDocumentStatus;
  chunksCount: number;
  errorMessage: string | null;
  createdAt: string;
}
