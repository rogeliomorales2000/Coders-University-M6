import { Injectable, Logger } from '@nestjs/common';
import { OllamaEmbeddings } from '@langchain/ollama';
import type { EmbeddingPort } from '../domain/embedding.port.js';
import { RagDependencyError } from '../domain/rag.errors.js';

export interface OllamaEmbeddingConfig {
  baseUrl: string;
  model: string;
  headers?: Record<string, string>;
}

function firstNonEmpty(
  ...values: Array<string | undefined>
): string | undefined {
  for (const value of values) {
    const normalized = value?.trim();
    if (normalized) return normalized;
  }
  return undefined;
}

export function resolveOllamaEmbeddingConfig(
  env: NodeJS.ProcessEnv = process.env,
): OllamaEmbeddingConfig {
  const baseUrl = (
    firstNonEmpty(
      env.RAG_OLLAMA_BASE_URL,
      env.OLLAMA_EMBEDDING_BASE_URL,
      env.OLLAMA_BASE_URL,
    ) ?? 'http://localhost:11434'
  ).replace(/\/+$/, '');

  // Nunca usar OLLAMA_MODEL aqui: ele aponta para o modelo de chat, que pode
  // não suportar embeddings. O fallback correto é um modelo de embedding.
  const model =
    firstNonEmpty(env.RAG_EMBEDDING_MODEL, env.OLLAMA_EMBEDDING_MODEL) ??
    'nomic-embed-text';

  const apiKey = firstNonEmpty(env.RAG_OLLAMA_API_KEY, env.OLLAMA_API_KEY);

  return {
    baseUrl,
    model,
    headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : undefined,
  };
}

@Injectable()
export class OllamaEmbeddingAdapter implements EmbeddingPort {
  private readonly logger = new Logger(OllamaEmbeddingAdapter.name);
  private readonly embeddings: OllamaEmbeddings;
  private readonly model: string;
  private readonly baseUrl: string;

  constructor() {
    const config = resolveOllamaEmbeddingConfig();
    this.model = config.model;
    this.baseUrl = config.baseUrl;
    this.embeddings = new OllamaEmbeddings({
      baseUrl: config.baseUrl,
      model: config.model,
      ...(config.headers ? { headers: config.headers } : {}),
    });
    this.logger.log(`RAG embeddings: ${config.model} em ${config.baseUrl}`);
  }

  async embedDocuments(texts: string[]): Promise<number[][]> {
    try {
      return await this.embeddings.embedDocuments(texts);
    } catch (e) {
      const detail = e instanceof Error ? e.message : String(e);
      this.logger.warn(
        `Falha ao gerar embeddings em ${this.baseUrl} com ${this.model}: ${detail}`,
      );
      throw new RagDependencyError(
        `Falha ao gerar embeddings (Ollama: ${this.model}): ${detail}`,
      );
    }
  }

  async embedQuery(text: string): Promise<number[]> {
    try {
      return await this.embeddings.embedQuery(text);
    } catch (e) {
      const detail = e instanceof Error ? e.message : String(e);
      this.logger.warn(
        `Falha ao gerar embedding da consulta em ${this.baseUrl} com ${this.model}: ${detail}`,
      );
      throw new RagDependencyError(
        `Falha ao gerar embedding da consulta (Ollama: ${this.model}): ${detail}`,
      );
    }
  }
}
