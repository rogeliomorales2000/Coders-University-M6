import { describe, expect, it } from 'vitest';
import { resolveOllamaEmbeddingConfig } from './ollama-embedding.adapter.js';

describe('resolveOllamaEmbeddingConfig', () => {
  it('prioriza as variáveis específicas de embedding e remove a barra final', () => {
    const config = resolveOllamaEmbeddingConfig({
      RAG_OLLAMA_BASE_URL: 'http://localhost:11434/',
      RAG_EMBEDDING_MODEL: 'nomic-embed-text',
      RAG_OLLAMA_API_KEY: 'rag-key',
      OLLAMA_BASE_URL: 'https://ollama.com',
      OLLAMA_MODEL: 'gemma4:31b',
      OLLAMA_API_KEY: 'chat-key',
    });

    expect(config.baseUrl).toBe('http://localhost:11434');
    expect(config.model).toBe('nomic-embed-text');
    expect(config.headers).toEqual({ Authorization: 'Bearer rag-key' });
  });

  it('usa OLLAMA_EMBEDDING_* como fallback sem cair no modelo de chat', () => {
    const config = resolveOllamaEmbeddingConfig({
      OLLAMA_BASE_URL: 'https://ollama.com',
      OLLAMA_MODEL: 'gemma4:31b',
      OLLAMA_EMBEDDING_BASE_URL: 'http://localhost:11434',
      OLLAMA_EMBEDDING_MODEL: 'nomic-embed-text',
      OLLAMA_API_KEY: 'chat-key',
    });

    expect(config.baseUrl).toBe('http://localhost:11434');
    expect(config.model).toBe('nomic-embed-text');
    expect(config.headers).toEqual({ Authorization: 'Bearer chat-key' });
  });

  it('tem fallback local e modelo de embedding padrão', () => {
    const config = resolveOllamaEmbeddingConfig({});

    expect(config.baseUrl).toBe('http://localhost:11434');
    expect(config.model).toBe('nomic-embed-text');
    expect(config.headers).toBeUndefined();
  });
});
