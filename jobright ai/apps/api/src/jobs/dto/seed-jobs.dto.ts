import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class SeedJobsDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  roleHint?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  count?: number;
}
