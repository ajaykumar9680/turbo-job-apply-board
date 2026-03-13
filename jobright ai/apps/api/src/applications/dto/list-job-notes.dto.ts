import { IsString, MaxLength } from 'class-validator';

export class ListJobNotesDto {
  @IsString()
  @MaxLength(60)
  savedJobId!: string;
}
