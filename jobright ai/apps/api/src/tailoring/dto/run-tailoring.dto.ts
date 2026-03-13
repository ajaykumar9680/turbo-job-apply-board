import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class RunTailoringDto {
  @IsString()
  @MinLength(40)
  @MaxLength(20000)
  resumeText!: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  savedJobId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  targetRole?: string;
}
