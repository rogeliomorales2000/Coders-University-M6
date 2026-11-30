import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { WebSearchService } from './web-search.service.js';

interface WebSearchBody {
  query?: string;
  limit?: number;
}

@Controller('tools/web-search')
export class WebSearchController {
  constructor(private readonly webSearchService: WebSearchService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  async search(@Body() body: WebSearchBody) {
    const query = typeof body?.query === 'string' ? body.query : '';
    const limit = typeof body?.limit === 'number' ? body.limit : 5;
    return this.webSearchService.search(query, limit);
  }
}
