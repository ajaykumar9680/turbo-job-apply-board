import { InterviewType } from '@prisma/client';
import { IsDateString, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateInterviewDto {
  @IsOptional()
  @IsEnum(InterviewType)
  interviewType?: InterviewType;

  @IsOptional()
  @IsDateString()
  scheduledAt?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  mode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}
