import {
  IsBoolean,
  IsInt,
  IsMilitaryTime,
  Max,
  Min,
} from 'class-validator';

export class CreateAvailabilityDto {
  @IsInt()
  @Min(0)
  @Max(6)
  dayOfWeek: number;

  @IsMilitaryTime()
  startTime: string;

  @IsMilitaryTime()
  endTime: string;

  @IsBoolean()
  isAvailable: boolean;
}
