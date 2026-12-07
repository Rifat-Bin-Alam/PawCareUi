import {
  IsBoolean,
  IsDateString,
  IsMilitaryTime,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class UpdateAvailabilityExceptionDto {
  @IsOptional()
  @IsDateString({ strict: true })
  exceptionDate?: string;

  @IsOptional()
  @IsBoolean()
  isUnavailable?: boolean;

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
