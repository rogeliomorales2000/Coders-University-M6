import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { WebSearchService } from './web-search.service.js';

describe('WebSearchService', () => {
  const service = new WebSearchService();
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('throws BadRequestException for empty query', async () => {
    await expect(service.search('')).rejects.toThrow('Query is required');
  });

  it('throws BadRequestException for query too long', async () => {
    await expect(service.search('a'.repeat(501))).rejects.toThrow(
      'Query exceeds 500 characters',
    );
  });

  it('parses results from HTML fixture', async () => {
    const fixtureHtml = `
      <html><body>
        <a href="/url?q=https%3A%2F%2Fexample.com%2Fpage1&sa=U">Example <b>Title</b> 1</a>
        <a href="/url?q=https%3A%2F%2Fexample.org%2Fpage2&sa=U">Example Title 2</a>
      </body></html>
    `;
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      text: () => Promise.resolve(fixtureHtml),
    }) as unknown as typeof fetch;

    const result = await service.search('test query', 5);
    expect(result.query).toBe('test query');
    expect(result.source).toBe('google_scrape');
    expect(result.results.length).toBeGreaterThan(0);
    expect(result.results[0].url).toContain('example.com');
  });
});
