import { IsString, MaxLength } from 'class-validator';

export class CreateJobNoteDto {
  @IsString()
  @MaxLength(60)
  savedJobId!: string;

  @IsString()
  @MaxLength(3000)
  body!: string;
}
