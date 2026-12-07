import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Booking } from './entities/booking.entity';
import { RescheduleRequest } from './entities/reschedule-request.entity';
import { TimeSlot } from '../availability/entities/time-slot.entity';
import { User } from '../users/entities/user.entity';

import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';

import { PetsModule } from '../pets/pets.module';
import { ServicesModule } from '../services/services.module';
import { UsersModule } from '../users/users.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { AvailabilityModule } from '../availability/availability.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Booking, RescheduleRequest, TimeSlot, User]),
    PetsModule,
    ServicesModule,
    UsersModule,
    NotificationsModule,
    AvailabilityModule,
  ],
  controllers: [BookingsController],
  providers: [BookingsService],
  exports: [BookingsService],
})
export class BookingsModule {}
