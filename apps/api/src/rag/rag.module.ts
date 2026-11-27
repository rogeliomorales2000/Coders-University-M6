import { Logger, Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { EMBEDDING_PORT } from './domain/embedding.port.js';
import { VECTOR_STORE_PORT } from './domain/vector-store.port.js';
import { IngestTextUseCase } from './application/use-cases/ingest-text.use-case.js';
import { IngestFilesUseCase } from './application/use-cases/ingest-files.use-case.js';
import { ListDocumentsUseCase } from './application/use-cases/list-documents.use-case.js';
import { RetrieveRagContextUseCase } from './application/use-cases/retrieve-rag-context.use-case.js';
import { OllamaEmbeddingAdapter } from './infrastructure/ollama-embedding.adapter.js';
import { QdrantVectorStoreAdapter } from './infrastructure/qdrant-vector-store.adapter.js';
import { PrismaRagRepository } from './infrastructure/prisma-rag.repository.js';
import { RagController } from './interface/http/rag.controller.js';
import type { CachePort } from '../cache/domain/cache.port.js';
import { NoopCacheAdapter } from '../cache/infrastructure/noop-cache.adapter.js';
import { RedisCacheAdapter } from '../cache/infrastructure/redis-cache.adapter.js';
import { Redis } from 'ioredis';

const CACHE_PORT = 'CACHE_PORT';

@Module({
  imports: [PrismaModule],
  controllers: [RagController],
  providers: [
    PrismaRagRepository,
    { provide: EMBEDDING_PORT, useClass: OllamaEmbeddingAdapter },
    { provide: VECTOR_STORE_PORT, useClass: QdrantVectorStoreAdapter },
    {
      provide: CACHE_PORT,
      useFactory: () => {
        const logger = new Logger('RagCache');
        const enabled =
          (process.env.CACHE_ENABLED ?? 'true').toLowerCase() !== 'false';
        if (!enabled) {
          logger.log('RAG cache disabled (CACHE_ENABLED=false)');
          return new NoopCacheAdapter();
        }
        const redisUrl = process.env.REDIS_URL ?? process.env.CACHE_REDIS_URL;
        if (redisUrl) {
          try {
            const client = new Redis(redisUrl);
            logger.log('RAG cache using Redis');
            return new RedisCacheAdapter(client as any);
          } catch (err) {
            logger.warn(
              `Failed to init Redis cache, falling back to noop: ${String(err)}`,
            );
            return new NoopCacheAdapter();
          }
        }
        logger.log('RAG cache noop (no REDIS_URL set)');
        return new NoopCacheAdapter();
      },
    },
    {
      provide: IngestTextUseCase,
      useFactory: (
        repo: PrismaRagRepository,
        emb: OllamaEmbeddingAdapter,
        vs: QdrantVectorStoreAdapter,
      ) => new IngestTextUseCase(repo, emb, vs),
      inject: [PrismaRagRepository, EMBEDDING_PORT, VECTOR_STORE_PORT],
    },
    {
      provide: IngestFilesUseCase,
      useFactory: (
        repo: PrismaRagRepository,
        emb: OllamaEmbeddingAdapter,
        vs: QdrantVectorStoreAdapter,
      ) => new IngestFilesUseCase(repo, emb, vs),
      inject: [PrismaRagRepository, EMBEDDING_PORT, VECTOR_STORE_PORT],
    },
    {
      provide: ListDocumentsUseCase,
      useFactory: (repo: PrismaRagRepository) => new ListDocumentsUseCase(repo),
      inject: [PrismaRagRepository],
    },
    {
      provide: RetrieveRagContextUseCase,
      useFactory: (
        repo: PrismaRagRepository,
        emb: OllamaEmbeddingAdapter,
        vs: QdrantVectorStoreAdapter,
        cache: CachePort,
      ) => {
        const ttl = Number(process.env.RAG_CACHE_TTL_SECONDS ?? '600');
        return new RetrieveRagContextUseCase(
          repo,
          emb,
          vs,
          cache,
          Number.isFinite(ttl) && ttl > 0 ? ttl : 600,
        );
      },
      inject: [
        PrismaRagRepository,
        EMBEDDING_PORT,
        VECTOR_STORE_PORT,
        CACHE_PORT,
      ],
    },
  ],
  exports: [RetrieveRagContextUseCase],
})
export class RagModule {}
