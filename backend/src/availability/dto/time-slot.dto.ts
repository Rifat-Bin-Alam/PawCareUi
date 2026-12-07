import {
  IsDateString,
  IsEnum,
  IsInt,
  IsMilitaryTime,
  IsOptional,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { TimeSlotStatus } from '../entities/time-slot.entity';

export class CreateTimeSlotDto {
  @IsDateString({ strict: true })
  slotDate: string;

  @IsMilitaryTime()
  startTime: string;

  @IsMilitaryTime()
  endTime: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  serviceId?: number;
}

export class UpdateTimeSlotStatusDto {
  @IsEnum([TimeSlotStatus.AVAILABLE, TimeSlotStatus.UNAVAILABLE])
  status: TimeSlotStatus.AVAILABLE | TimeSlotStatus.UNAVAILABLE;
}
