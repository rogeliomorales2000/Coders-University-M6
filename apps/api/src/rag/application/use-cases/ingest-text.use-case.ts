import { randomUUID } from 'node:crypto';
import type { EmbeddingPort } from '../../domain/embedding.port.js';
import type { VectorStorePort } from '../../domain/vector-store.port.js';
import {
  RagParsingError,
  RagValidationError,
} from '../../domain/rag.errors.js';
import { chunkText } from '../../infrastructure/chunking.js';
import type { PrismaRagRepository } from '../../infrastructure/prisma-rag.repository.js';

export class IngestTextUseCase {
  constructor(
    private readonly repo: PrismaRagRepository,
    private readonly embeddings: EmbeddingPort,
    private readonly vectorStore: VectorStorePort,
  ) {}

  async execute(input: { text: string; title?: string | null }) {
    const text = (input.text ?? '').trim();
    if (!text) {
      throw new RagValidationError('O texto é obrigatório.');
    }
    const title = input.title?.trim().slice(0, 200) || null;

    const doc = await this.repo.createDocument({
      sourceType: 'TEXT',
      title,
      filename: null,
      mimeType: 'text/plain',
      status: 'PROCESSING',
    });

    try {
      const chunks = chunkText(text);
      if (chunks.length === 0) {
        throw new RagParsingError('Nenhum conteúdo extraído do texto.');
      }
      const vectors = await this.embeddings.embedDocuments(chunks);
      const items = chunks.map((content, i) => {
        const chunkId = randomUUID();
        const vectorId = chunkId;
        return {
          id: vectorId,
          vector: vectors[i],
          payload: {
            documentId: doc.id,
            chunkId,
            chunkIndex: i,
            sourceName: title ?? 'texto',
          },
          content,
          chunkIndex: i,
          chunkId,
          vectorId,
        };
      });
      await this.vectorStore.upsert(
        items.map((it) => ({
          id: it.vectorId,
          vector: it.vector,
          payload: it.payload,
        })),
      );
      await this.repo.createChunks(
        doc.id,
        items.map((it) => ({
          chunkIndex: it.chunkIndex,
          content: it.content,
          vectorId: it.vectorId,
        })),
      );
      await this.repo.updateDocument(doc.id, {
        status: 'COMPLETED',
        chunksCount: chunks.length,
        errorMessage: null,
      });
      return {
        documentId: doc.id,
        status: 'COMPLETED' as const,
        chunksCount: chunks.length,
      };
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Falha na ingestão.';
      await this.repo.updateDocument(doc.id, {
        status: 'FAILED',
        errorMessage: msg,
        chunksCount: 0,
      });
      throw e;
    }
  }
}
