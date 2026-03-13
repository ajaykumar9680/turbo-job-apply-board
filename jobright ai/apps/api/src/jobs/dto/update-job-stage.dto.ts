import { ApplicationStage } from '@prisma/client';
import { IsEnum } from 'class-validator';

export class UpdateJobStageDto {
  @IsEnum(ApplicationStage)
  stage!: ApplicationStage;
}
