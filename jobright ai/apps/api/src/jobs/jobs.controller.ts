import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/current-user.decorator';
import { AuthUser } from '../common/auth-user.interface';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { ListJobsDto } from './dto/list-jobs.dto';
import { SeedJobsDto } from './dto/seed-jobs.dto';
import { UpdateJobStageDto } from './dto/update-job-stage.dto';
import { JobsService } from './jobs.service';

@Controller('jobs')
@UseGuards(JwtAuthGuard)
export class JobsController {
  constructor(private readonly jobs: JobsService) {}

  @Get()
  async list(@CurrentUser() user: AuthUser, @Query() query: ListJobsDto) {
    return this.jobs.list(user.userId, query);
  }

  @Patch(':jobId/stage')
  async updateStage(
    @CurrentUser() user: AuthUser,
    @Param('jobId') jobId: string,
    @Body() input: UpdateJobStageDto
  ) {
    return this.jobs.updateStage(user.userId, jobId, input.stage);
  }

  @Post('seed')
  async seed(@CurrentUser() user: AuthUser, @Body() input: SeedJobsDto) {
    return this.jobs.seedForUser(user.userId, input);
  }
}
