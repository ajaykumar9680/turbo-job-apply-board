import { TaskStatus } from '@prisma/client';
import { IsEnum, IsOptional } from 'class-validator';

export class ListTasksDto {
  @IsOptional()
  @IsEnum(TaskStatus)
  status?: TaskStatus;
}
