import { describe, expect, it } from 'vitest';
import { buildRagCacheKey, normalizeRagQuery } from './key.util.js';

describe('cache key util', () => {
  it('normalizes query (trim, lower, collapse spaces)', () => {
    expect(normalizeRagQuery('  Hello   World  ')).toBe('hello world');
  });

  it('builds stable key for same normalized query', () => {
    const k1 = buildRagCacheKey(normalizeRagQuery('A B'));
    const k2 = buildRagCacheKey(normalizeRagQuery('  a   b  '));
    expect(k1).toBe(k2);
    expect(k1.startsWith('rag:retrieval:')).toBe(true);
  });
});
