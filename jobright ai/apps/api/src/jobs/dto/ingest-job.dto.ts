import { IsDateString, IsOptional, IsString, IsUrl, MaxLength } from 'class-validator';

export class IngestJobDto {
  @IsString()
  @MaxLength(200)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  company?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  location?: string;

  @IsUrl({ require_tld: false })
  url!: string;

  @IsOptional()
  @IsString()
  @MaxLength(8000)
  description?: string;

  @IsOptional()
  @IsDateString()
  scrapedAt?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  source?: string;

}
