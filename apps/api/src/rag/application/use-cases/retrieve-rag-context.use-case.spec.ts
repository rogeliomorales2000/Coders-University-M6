import { describe, expect, it, vi } from 'vitest';
import { RetrieveRagContextUseCase } from './retrieve-rag-context.use-case.js';

describe('RetrieveRagContextUseCase (cache)', () => {
  it('returns cached text on hit without calling embeddings/vector/repo', async () => {
    const repo = { findChunksByIds: vi.fn() } as any;
    const embeddings = { embedQuery: vi.fn() } as any;
    const vectorStore = { search: vi.fn() } as any;
    const cache = {
      get: vi.fn(async () => JSON.stringify({ text: 'cached context' })),
      set: vi.fn(async () => {}),
    } as any;

    const useCase = new RetrieveRagContextUseCase(
      repo,
      embeddings,
      vectorStore,
      cache,
      600,
    );
    const result = await useCase.execute('Hello World');

    expect(result).toBe('cached context');
    expect(embeddings.embedQuery).not.toHaveBeenCalled();
    expect(vectorStore.search).not.toHaveBeenCalled();
    expect(repo.findChunksByIds).not.toHaveBeenCalled();
    expect(cache.set).not.toHaveBeenCalled();
  });

  it('on miss computes and stores in cache', async () => {
    const repo = {
      findChunksByIds: vi.fn(async () => [
        { id: 'row-1', vectorId: 'c1', content: 'chunk1' },
      ]),
    } as any;
    const embeddings = { embedQuery: vi.fn(async () => [0.1]) } as any;
    const vectorStore = {
      search: vi.fn(async () => [{ chunkId: 'c1', score: 0.9 }]),
    } as any;
    const cache = {
      get: vi.fn(async () => null),
      set: vi.fn(async () => {}),
    } as any;

    const useCase = new RetrieveRagContextUseCase(
      repo,
      embeddings,
      vectorStore,
      cache,
      600,
    );
    const result = await useCase.execute('query');

    expect(result).toContain('chunk1');
    expect(cache.set).toHaveBeenCalledTimes(1);
    const setArg = cache.set.mock.calls[0];
    expect(setArg[0]).toContain('rag:retrieval:');
  });
});
