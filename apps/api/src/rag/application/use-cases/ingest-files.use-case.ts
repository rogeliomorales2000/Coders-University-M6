import { randomUUID } from 'node:crypto';
import type { EmbeddingPort } from '../../domain/embedding.port.js';
import type { VectorStorePort } from '../../domain/vector-store.port.js';
import {
  RagParsingError,
  RagValidationError,
} from '../../domain/rag.errors.js';
import { chunkText } from '../../infrastructure/chunking.js';
import { extractTextFromBuffer } from '../../infrastructure/parsing.js';
import type { PrismaRagRepository } from '../../infrastructure/prisma-rag.repository.js';

export interface UploadedFileLike {
  originalname: string;
  mimetype?: string;
  buffer: Buffer;
}

export class IngestFilesUseCase {
  constructor(
    private readonly repo: PrismaRagRepository,
    private readonly embeddings: EmbeddingPort,
    private readonly vectorStore: VectorStorePort,
  ) {}

  async execute(files: UploadedFileLike[]) {
    const results: Array<{
      filename: string;
      documentId?: string;
      status: 'COMPLETED' | 'FAILED';
      chunksCount?: number;
      errorMessage?: string;
    }> = [];

    for (const file of files) {
      const filename = file.originalname || 'arquivo';
      const ext = filename.toLowerCase().split('.').pop() ?? '';
      const allowed = ['md', 'txt', 'pdf', 'doc', 'docx'];
      if (!allowed.includes(ext)) {
        results.push({
          filename,
          status: 'FAILED',
          errorMessage: `Formato não suportado: .${ext}`,
        });
        continue;
      }
      const doc = await this.repo.createDocument({
        sourceType: 'FILE',
        title: null,
        filename,
        mimeType: file.mimetype ?? null,
        status: 'PROCESSING',
      });
      try {
        const text = await extractTextFromBuffer(
          file.buffer,
          filename,
          file.mimetype ?? null,
        );
        const cleaned = (text ?? '').trim();
        if (!cleaned) {
          throw new RagParsingError('Nenhum texto extraível do arquivo.');
        }
        const chunks = chunkText(cleaned);
        if (chunks.length === 0) {
          throw new RagParsingError('Nenhum conteúdo após chunking.');
        }
        const vectors = await this.embeddings.embedDocuments(chunks);
        const items = chunks.map((content, i) => {
          const vectorId = randomUUID();
          return {
            vectorId,
            vector: vectors[i],
            content,
            chunkIndex: i,
          };
        });
        await this.vectorStore.upsert(
          items.map((it) => ({
            id: it.vectorId,
            vector: it.vector,
            payload: {
              documentId: doc.id,
              chunkId: it.vectorId,
              chunkIndex: it.chunkIndex,
              sourceName: filename,
            },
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
        results.push({
          filename,
          documentId: doc.id,
          status: 'COMPLETED',
          chunksCount: chunks.length,
        });
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Falha na ingestão.';
        await this.repo.updateDocument(doc.id, {
          status: 'FAILED',
          errorMessage: msg,
          chunksCount: 0,
        });
        results.push({
          filename,
          documentId: doc.id,
          status: 'FAILED',
          errorMessage: msg,
        });
      }
    }
    return { results };
  }
}
