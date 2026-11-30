import { tool } from '@langchain/core/tools';
import { z } from 'zod';
import { WebSearchService } from '../../web-search/web-search.service.js';

const webSearchService = new WebSearchService();

export const webSearchTool = tool(
  async ({ query, limit }) => {
    try {
      const result = await webSearchService.search(query, limit ?? 5);
      return JSON.stringify(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Search failed';
      return JSON.stringify({ error: message, query, results: [] });
    }
  },
  {
    name: 'web_search_google',
    description:
      'Search the web using Google (scraping). Returns titles, URLs, and snippets for a query. Use when you need current information from the internet.',
    schema: z.object({
      query: z.string().min(1).max(500).describe('The search query'),
      limit: z
        .number()
        .int()
        .min(1)
        .max(10)
        .optional()
        .describe('Max number of results (default 5)'),
    }),
  },
);
