import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { SearchRequestDto } from './dto/search.dto';
import { SearchResponse, SearchService } from './search.service';

@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Post()
  @HttpCode(200)
  async search(@Body() dto: SearchRequestDto): Promise<SearchResponse> {
    return this.searchService.search(dto);
  }
}
