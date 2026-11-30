import {
  Injectable,
  Logger,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';

export interface WebSearchResult {
  title: string;
  url: string;
  snippet: string;
}

export interface WebSearchResponse {
  query: string;
  results: WebSearchResult[];
  source: 'google_scrape';
}

@Injectable()
export class WebSearchService {
  private readonly logger = new Logger(WebSearchService.name);
  private readonly timeoutMs = Number(
    process.env.WEB_SEARCH_SCRAPE_TIMEOUT_MS ?? 12000,
  );
  private readonly userAgent =
    process.env.WEB_SEARCH_USER_AGENT ??
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

  async search(query: string, limit = 5): Promise<WebSearchResponse> {
    const trimmed = query.trim();
    if (!trimmed) {
      throw new BadRequestException('Query is required');
    }
    if (trimmed.length > 500) {
      throw new BadRequestException('Query exceeds 500 characters');
    }
    const safeLimit = Math.min(Math.max(1, Math.floor(limit)), 10);

    const searchUrl = new URL('https://www.google.com/search');
    searchUrl.searchParams.set('q', trimmed);
    searchUrl.searchParams.set('num', String(safeLimit));
    searchUrl.searchParams.set('hl', 'pt-BR');

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

      const res = await fetch(searchUrl.toString(), {
        method: 'GET',
        headers: {
          'User-Agent': this.userAgent,
          Accept:
            'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7',
        },
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!res.ok) {
        this.logger.warn(`Google search returned status ${res.status}`);
        throw new Error(`Google search failed with status ${res.status}`);
      }

      const html = await res.text();
      const results = this.parseResults(html, safeLimit);

      return {
        query: trimmed,
        results,
        source: 'google_scrape',
      };
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Web search failed: ${message}`);
      throw new InternalServerErrorException('Web search failed');
    }
  }

  private parseResults(html: string, limit: number): WebSearchResult[] {
    const results: WebSearchResult[] = [];

    // Very naive parsing: look for /url?q= links in anchors
    // This is brittle and may break; it's a minimal implementation.
    const linkRegex =
      /<a[^>]+href="\/url\?q=([^"&]+)[^"]*"[^>]*>([\s\S]*?)<\/a>/gi;
    let match: RegExpExecArray | null;

    while ((match = linkRegex.exec(html)) !== null && results.length < limit) {
      try {
        const rawUrl = decodeURIComponent(match[1]);
        // Skip google internal links
        if (rawUrl.includes('google.com/search') || rawUrl.startsWith('/'))
          continue;
        const rawTitle = match[2]
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (!rawTitle || !rawUrl.startsWith('http')) continue;

        results.push({
          title: rawTitle.slice(0, 300),
          url: rawUrl,
          snippet: '', // snippet extraction is complex; leave empty for now
        });
      } catch {
        // skip malformed entries
      }
    }

    return results;
  }
}
