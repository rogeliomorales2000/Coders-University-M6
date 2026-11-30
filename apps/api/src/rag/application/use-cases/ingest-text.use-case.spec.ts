import { describe, expect, it, vi } from 'vitest';
import { IngestTextUseCase } from './ingest-text.use-case.js';
import { RagValidationError } from '../../domain/rag.errors.js';

describe('IngestTextUseCase', () => {
  it('throws when text is empty', async () => {
    const repo = {
      createDocument: vi.fn(),
      updateDocument: vi.fn(),
      createChunks: vi.fn(),
    } as any;
    const embeddings = { embedDocuments: vi.fn(), embedQuery: vi.fn() } as any;
    const vectorStore = {
      upsert: vi.fn(),
      search: vi.fn(),
      deleteByDocumentId: vi.fn(),
    } as any;

    const useCase = new IngestTextUseCase(repo, embeddings, vectorStore);

    await expect(useCase.execute({ text: '   ' })).rejects.toBeInstanceOf(
      RagValidationError,
    );
    expect(repo.createDocument).not.toHaveBeenCalled();
  });

  it('ingests text and returns chunksCount', async () => {
    const repo = {
      createDocument: vi.fn(async () => ({ id: 'doc-1' })),
      updateDocument: vi.fn(async () => ({})),
      createChunks: vi.fn(async () => {}),
    } as any;
    const embeddings = {
      embedDocuments: vi.fn(async () => [[0.1, 0.2]]),
      embedQuery: vi.fn(),
    } as any;
    const vectorStore = {
      upsert: vi.fn(async () => {}),
      search: vi.fn(),
      deleteByDocumentId: vi.fn(),
    } as any;

    const useCase = new IngestTextUseCase(repo, embeddings, vectorStore);
    const result = await useCase.execute({
      text: 'Hello world',
      title: 'Test',
    });

    expect(result.status).toBe('COMPLETED');
    expect(result.chunksCount).toBeGreaterThanOrEqual(1);
    expect(repo.createDocument).toHaveBeenCalled();
    expect(embeddings.embedDocuments).toHaveBeenCalled();
    expect(vectorStore.upsert).toHaveBeenCalled();
  });
});
