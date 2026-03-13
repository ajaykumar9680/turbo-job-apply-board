import { IsDateString, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateTaskDto {
  @IsString()
  @MaxLength(180)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  savedJobId?: string;

  @IsOptional()
  @IsDateString()
  dueAt?: string;
}
