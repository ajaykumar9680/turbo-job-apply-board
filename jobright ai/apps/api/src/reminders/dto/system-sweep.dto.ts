import { IsOptional, IsString, MaxLength } from 'class-validator';

export class SystemSweepDto {
  @IsOptional()
  @IsString()
  @MaxLength(60)
  userId?: string;
}
