export type RagSourceType = 'TEXT' | 'FILE';

export interface RagChunkInput {
  content: string;
  chunkIndex: number;
}

export interface RagSearchResult {
  content: string;
  documentId: string;
  chunkId: string;
  chunkIndex: number;
  score: number;
}
