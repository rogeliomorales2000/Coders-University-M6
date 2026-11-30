export const DEFAULT_OLLAMA_MODEL = 'llama3.2';

export function resolveDefaultModel(): string {
  return process.env.OLLAMA_MODEL?.trim() || DEFAULT_OLLAMA_MODEL;
}
