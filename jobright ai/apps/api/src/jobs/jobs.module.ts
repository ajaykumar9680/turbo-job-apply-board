import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ExtJobsController } from './ext-jobs.controller';
import { JobsController } from './jobs.controller';
import { JobsService } from './jobs.service';

@Module({
  imports: [AuthModule],
  controllers: [JobsController, ExtJobsController],
  providers: [JobsService]
})
export class JobsModule {}
