import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  IsNotEmpty,
  MaxLength,
  Min,
  Matches,
} from 'class-validator';

import { Type } from 'class-transformer';

export class CreateBookingDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  petId!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  serviceId!: number;

  @IsDateString({ strict: true })
  bookingDate!: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'bookingTime must be in HH:mm format',
  })
  bookingTime!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  timeSlotId?: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  symptomSummary?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  rebookedFromBookingId?: number;
}
