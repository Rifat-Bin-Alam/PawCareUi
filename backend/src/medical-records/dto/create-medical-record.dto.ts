import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateMedicalRecordDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  bookingId: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  diagnosis?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  treatment?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  examinationNotes?: string;

  @IsOptional()
  @IsString()
  @MaxLength(3000)
  prescription?: string;

  @IsOptional()
  @IsString()
  @MaxLength(3000)
  followUpAdvice?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  followUpDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  petHealthStatus?: string;

  @IsOptional()
  @IsString()
  @MaxLength(3000)
  simplifiedSummary?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  examinationDate?: string;
}
