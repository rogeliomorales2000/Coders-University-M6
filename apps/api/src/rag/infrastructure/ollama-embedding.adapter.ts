import { Injectable } from '@nestjs/common';
import { OllamaEmbeddings } from '@langchain/ollama';
import type { EmbeddingPort } from '../domain/embedding.port.js';
import { RagDependencyError } from '../domain/rag.errors.js';

@Injectable()
export class OllamaEmbeddingAdapter implements EmbeddingPort {
  private embeddings: OllamaEmbeddings;

  constructor() {
    const baseUrl = process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434';
    const model =
      process.env.RAG_EMBEDDING_MODEL ??
      process.env.OLLAMA_MODEL ??
      'nomic-embed-text';
    this.embeddings = new OllamaEmbeddings({
      baseUrl,
      model,
    });
  }

  async embedDocuments(texts: string[]): Promise<number[][]> {
    try {
      return await this.embeddings.embedDocuments(texts);
    } catch (e) {
      throw new RagDependencyError('Falha ao gerar embeddings (Ollama).');
    }
  }

  async embedQuery(text: string): Promise<number[]> {
    try {
      return await this.embeddings.embedQuery(text);
    } catch (e) {
      throw new RagDependencyError(
        'Falha ao gerar embedding da consulta (Ollama).',
      );
    }
  }
}
