import { createHash } from 'node:crypto';

export function normalizeRagQuery(text: string): string {
  return (text ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function buildRagCacheKey(normalizedQuery: string): string {
  const hash = createHash('sha256')
    .update(normalizedQuery, 'utf8')
    .digest('hex');
  return `rag:retrieval:${hash}`;
}
