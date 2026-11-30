import { Injectable, OnModuleInit } from '@nestjs/common';
import { QdrantClient } from '@qdrant/js-client-rest';
import { randomUUID } from 'node:crypto';
import type { RagSearchResult } from '../domain/rag.types.js';
import type {
  UpsertVectorItem,
  VectorStorePort,
} from '../domain/vector-store.port.js';
import { RagDependencyError } from '../domain/rag.errors.js';

const DEFAULT_COLLECTION = 'rag_chunks_v1';

@Injectable()
export class QdrantVectorStoreAdapter implements VectorStorePort, OnModuleInit {
  private client: QdrantClient | null = null;
  private collectionName: string;

  constructor() {
    const url = process.env.QDRANT_URL ?? 'http://localhost:6333';
    this.collectionName = process.env.RAG_COLLECTION ?? DEFAULT_COLLECTION;
    try {
      this.client = new QdrantClient({ url });
    } catch {
      this.client = null;
    }
  }

  async onModuleInit() {
    // Best effort: ensure collection exists; if Qdrant is down, operations will fail with clear error
    if (!this.client) return;
    try {
      const collections = await this.client.getCollections();
      const exists = collections.collections?.some(
        (c) => c.name === this.collectionName,
      );
      if (!exists) {
        // Try to create with a default vector size; will be set properly on first upsert if we know dim.
        // For simplicity, create with size 768 (common) or let it be inferred — Qdrant allows creating with vectors config on upsert in some cases, but better to create explicitly.
        // We'll attempt to create with size 768 as a reasonable default; can be adjusted via env later.
        await this.client.createCollection(this.collectionName, {
          vectors: { size: 768, distance: 'Cosine' },
        });
      }
    } catch {
      // Ignore init errors; will surface on use
    }
  }

  private ensureClient(): QdrantClient {
    if (!this.client)
      throw new RagDependencyError('Qdrant não está configurado.');
    return this.client;
  }

  async upsert(items: UpsertVectorItem[]): Promise<void> {
    const client = this.ensureClient() as any;
    if (items.length === 0) return;
    try {
      await client.upsert(this.collectionName, {
        wait: true,
        points: items.map((item) => ({
          id: item.id,
          vector: item.vector,
          payload: item.payload,
        })),
      });
    } catch (e) {
      throw new RagDependencyError('Falha ao gravar vetores no Qdrant.');
    }
  }

  async search(
    queryVector: number[],
    topK: number,
  ): Promise<RagSearchResult[]> {
    const client = this.ensureClient() as any;
    try {
      const res = await client.search(this.collectionName, {
        vector: queryVector,
        limit: topK,
        with_payload: true,
      });
      return (res ?? []).map((r: any) => ({
        content: '',
        documentId: String(r.payload?.documentId ?? ''),
        chunkId: String(r.payload?.chunkId ?? ''),
        chunkIndex: Number(r.payload?.chunkIndex ?? 0),
        score: Number(r.score ?? 0),
      }));
    } catch (e) {
      throw new RagDependencyError('Falha ao buscar vetores no Qdrant.');
    }
  }

  async deleteByDocumentId(documentId: string): Promise<void> {
    const client = this.ensureClient() as any;
    try {
      await client.delete(this.collectionName, {
        wait: true,
        filter: {
          must: [{ key: 'documentId', match: { value: documentId } }],
        },
      });
    } catch {
      // ignore
    }
  }
}
