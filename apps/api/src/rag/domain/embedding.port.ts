export const EMBEDDING_PORT = Symbol('EMBEDDING_PORT');

export interface EmbeddingPort {
  embedDocuments(texts: string[]): Promise<number[][]>;
  embedQuery(text: string): Promise<number[]>;
}
