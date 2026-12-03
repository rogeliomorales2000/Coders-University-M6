import type { EmbeddingPort } from '../../domain/embedding.port.js';
import type { VectorStorePort } from '../../domain/vector-store.port.js';
import type { PrismaRagRepository } from '../../infrastructure/prisma-rag.repository.js';
import type { CachePort } from '../../../cache/domain/cache.port.js';
import {
  buildRagCacheKey,
  normalizeRagQuery,
} from '../../../cache/key.util.js';

const DEFAULT_TOP_K = 4;
const MAX_CONTEXT_CHARS = 3000;

export class RetrieveRagContextUseCase {
  constructor(
    private readonly repo: PrismaRagRepository,
    private readonly embeddings: EmbeddingPort,
    private readonly vectorStore: VectorStorePort,
    private readonly cache?: CachePort,
    private readonly cacheTtlSeconds?: number,
  ) {}

  async execute(query: string): Promise<string | null> {
    const q = (query ?? '').trim();
    if (!q) return null;
    const normalized = normalizeRagQuery(q);
    if (!normalized) return null;

    // Try cache
    if (this.cache) {
      try {
        const key = buildRagCacheKey(normalized);
        const cached = await this.cache.get(key);
        if (cached) {
          try {
            const parsed = JSON.parse(cached) as { text?: string };
            if (parsed && typeof parsed.text === 'string') {
              return parsed.text;
            }
          } catch {
            // ignore parse errors, treat as miss
          }
        }
      } catch {
        // cache failure: continue to retrieval
      }
    }

    try {
      const vector = await this.embeddings.embedQuery(q);
      const results = await this.vectorStore.search(vector, DEFAULT_TOP_K);
      if (!results || results.length === 0) return null;
      const ids = results.map((r) => r.chunkId).filter(Boolean);
      if (ids.length === 0) return null;
      const chunks = await this.repo.findChunksByIds(ids);
      if (chunks.length === 0) return null;
      // Preserve order by score desc from results
      const byId = new Map(chunks.map((c) => [c.vectorId, c.content]));
      const ordered = results
        .map((r) => byId.get(r.chunkId))
        .filter((c): c is string => typeof c === 'string' && c.length > 0);
      if (ordered.length === 0) return null;
      let text = ordered.join('\n\n---\n\n');
      if (text.length > MAX_CONTEXT_CHARS) {
        text = text.slice(0, MAX_CONTEXT_CHARS) + '\n…';
      }

      // Store in cache (best-effort)
      if (this.cache) {
        try {
          const key = buildRagCacheKey(normalized);
          await this.cache.set(
            key,
            JSON.stringify({ text }),
            this.cacheTtlSeconds,
          );
        } catch {
          // ignore cache write errors
        }
      }

      return text;
    } catch {
      return null; // best-effort fallback
    }
  }
}
