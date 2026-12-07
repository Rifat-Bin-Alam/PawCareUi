import {
  IsBoolean,
  IsDateString,
  IsMilitaryTime,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateAvailabilityExceptionDto {
  @IsDateString({ strict: true })
  exceptionDate: string;

  @IsBoolean()
  isUnavailable: boolean;

  @IsOptional()
  @IsMilitaryTime()
  startTime?: string;

  @IsOptional()
  @IsMilitaryTime()
  endTime?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string;
}
