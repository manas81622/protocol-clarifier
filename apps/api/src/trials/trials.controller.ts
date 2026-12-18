import { Body, Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { AdminTokenGuard } from '../common/guards/admin-token.guard';
import { IngestTrialsDto } from './dto/ingest-trials.dto';
import { IngestTrialsResponse, TrialsService } from './trials.service';

@Controller('trials')
export class TrialsController {
  constructor(private readonly trialsService: TrialsService) {}

  @Post('ingest')
  @HttpCode(200)
  @UseGuards(AdminTokenGuard)
  async ingest(@Body() dto: IngestTrialsDto): Promise<IngestTrialsResponse> {
    return this.trialsService.ingestBatch(dto.trials);
  }

  @Get(':nctId')
  async getOne(@Param('nctId') nctId: string) {
    return this.trialsService.findByNctId(nctId);
  }
}
