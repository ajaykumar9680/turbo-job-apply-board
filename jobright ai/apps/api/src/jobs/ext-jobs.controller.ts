import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/current-user.decorator';
import { AuthUser } from '../common/auth-user.interface';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { IngestJobDto } from './dto/ingest-job.dto';
import { JobsService } from './jobs.service';

@Controller('ext/jobs')
@UseGuards(JwtAuthGuard)
export class ExtJobsController {
  constructor(private readonly jobs: JobsService) {}

  @Post()
  async createFromExtension(@CurrentUser() user: AuthUser, @Body() payload: IngestJobDto) {
    const saved = await this.jobs.ingestFromExtension(user.userId, payload);
    return { ok: true, saved };
  }
}
