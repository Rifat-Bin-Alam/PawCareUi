import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AvailabilityController } from './availability.controller';
import { AvailabilityService } from './availability.service';

import { ProviderAvailability } from './entities/provider-availability.entity';
import { AvailabilityException } from './entities/availability-exception.entity';
import { TimeSlot } from './entities/time-slot.entity';

import { Service } from '../services/entities/service.entity';
import { Booking } from '../bookings/entities/booking.entity';

import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ProviderAvailability,
      AvailabilityException,
      TimeSlot,
      Service,
      Booking,
    ]),
    UsersModule,
  ],
  controllers: [AvailabilityController],
  providers: [AvailabilityService],
  exports: [AvailabilityService],
})
export class AvailabilityModule {}
