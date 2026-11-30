import type { RagSearchResult } from './rag.types.js';

export const VECTOR_STORE_PORT = Symbol('VECTOR_STORE_PORT');

export interface UpsertVectorItem {
  id: string;
  vector: number[];
  payload: {
    documentId: string;
    chunkId: string;
    chunkIndex: number;
    sourceName: string;
  };
}

export interface VectorStorePort {
  upsert(items: UpsertVectorItem[]): Promise<void>;
  search(queryVector: number[], topK: number): Promise<RagSearchResult[]>;
  deleteByDocumentId(documentId: string): Promise<void>;
}
