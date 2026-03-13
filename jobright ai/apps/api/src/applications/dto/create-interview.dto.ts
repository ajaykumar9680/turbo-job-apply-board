import { InterviewType } from '@prisma/client';
import { IsDateString, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateInterviewDto {
  @IsString()
  @MaxLength(60)
  savedJobId!: string;

  @IsEnum(InterviewType)
  interviewType!: InterviewType;

  @IsDateString()
  scheduledAt!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  mode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}
