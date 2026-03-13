import { IsOptional, IsString, MaxLength } from 'class-validator';

export class ListInterviewsDto {
  @IsOptional()
  @IsString()
  @MaxLength(60)
  savedJobId?: string;
}
