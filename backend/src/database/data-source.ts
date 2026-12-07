import 'reflect-metadata';
import 'dotenv/config';
import { DataSource } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { StaffProfile } from '../users/entities/staff-profile.entity';
import { ProviderApplication } from '../users/entities/provider-application.entity';
import { Department } from '../departments/entities/department.entity';
import { ServiceCategoryEntity } from '../departments/entities/service-category.entity';
import { Pet } from '../pets/entities/pet.entity';
import { Service } from '../services/entities/service.entity';
import { ProviderAvailability } from '../availability/entities/provider-availability.entity';
import { AvailabilityException } from '../availability/entities/availability-exception.entity';
import { TimeSlot } from '../availability/entities/time-slot.entity';
import { Booking } from '../bookings/entities/booking.entity';
import { RescheduleRequest } from '../bookings/entities/reschedule-request.entity';
import { Payment } from '../payments/entities/payment.entity';
import { MedicalRecord } from '../medical-records/entities/medical-record.entity';
import { Notification } from '../notifications/entities/notification.entity';
import { Review } from '../reviews/entities/review.entity';
import { InitialSchema1765100000000 } from './migrations/1765100000000-InitialSchema';

/**
 * Standalone TypeORM DataSource used by migration and seed CLI scripts.
 */
export const AppDataSource = new DataSource({
  type: 'better-sqlite3',
  database: process.env.DATABASE_PATH || 'pawcarehub.sqlite',
  entities: [
    User,
    StaffProfile,
    ProviderApplication,
    Department,
    ServiceCategoryEntity,
    Pet,
    Service,
    ProviderAvailability,
    AvailabilityException,
    TimeSlot,
    Booking,
    RescheduleRequest,
    Payment,
    MedicalRecord,
    Notification,
    Review,
  ],
  migrations: [InitialSchema1765100000000],
  synchronize: false,
});
