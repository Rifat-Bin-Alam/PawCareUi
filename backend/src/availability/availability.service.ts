import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { In, MoreThanOrEqual, Repository } from 'typeorm';

import { ProviderAvailability } from './entities/provider-availability.entity';
import { AvailabilityException } from './entities/availability-exception.entity';
import { TimeSlot, TimeSlotStatus } from './entities/time-slot.entity';

import { CreateAvailabilityDto } from './dto/create-availability.dto';
import { UpdateAvailabilityDto } from './dto/update-availability.dto';

import { CreateAvailabilityExceptionDto } from './dto/create-availability-exception.dto';
import { UpdateAvailabilityExceptionDto } from './dto/update-availability-exception.dto';
import { CreateTimeSlotDto } from './dto/time-slot.dto';

import { Service } from '../services/entities/service.entity';

import {
  Booking,
  BookingStatus,
} from '../bookings/entities/booking.entity';

@Injectable()
export class AvailabilityService {
  constructor(
    @InjectRepository(ProviderAvailability)
    private readonly availabilityRepository: Repository<ProviderAvailability>,

    @InjectRepository(AvailabilityException)
    private readonly exceptionsRepository: Repository<AvailabilityException>,

    @InjectRepository(TimeSlot)
    private readonly timeSlotsRepository: Repository<TimeSlot>,

    @InjectRepository(Service)
    private readonly servicesRepository: Repository<Service>,

    @InjectRepository(Booking)
    private readonly bookingsRepository: Repository<Booking>,
  ) {}

  private timeToMinutes(time: string): number {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  }

  private validateWorkingHours(
    startTime: string,
    endTime: string,
  ): void {
    const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

    if (!timePattern.test(startTime) || !timePattern.test(endTime)) {
      throw new BadRequestException(
        'Working hours must use HH:mm format',
      );
    }

    if (this.timeToMinutes(endTime) <= this.timeToMinutes(startTime)) {
      throw new BadRequestException(
        'Closing time must be later than opening time',
      );
    }
  }

  private validateDate(date: string): Date {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new BadRequestException(
        'Date must use YYYY-MM-DD format',
      );
    }

    const [year, month, day] = date.split('-').map(Number);
    const parsedDate = new Date(year, month - 1, day);

    if (
      parsedDate.getFullYear() !== year ||
      parsedDate.getMonth() !== month - 1 ||
      parsedDate.getDate() !== day
    ) {
      throw new BadRequestException('Invalid calendar date');
    }

    return parsedDate;
  }

  private getTodayDate(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  // ── Weekly Schedules ─────────────────────────────────────

  async createSchedule(
    providerId: number,
    dto: CreateAvailabilityDto,
  ): Promise<ProviderAvailability> {
    this.validateWorkingHours(dto.startTime, dto.endTime);

    const existing = await this.availabilityRepository.findOne({
      where: {
        providerId,
        dayOfWeek: dto.dayOfWeek,
      },
    });

    if (existing) {
      throw new ConflictException(
        'A schedule already exists for this day',
      );
    }

    const schedule = this.availabilityRepository.create({
      providerId,
      dayOfWeek: dto.dayOfWeek,
      startTime: dto.startTime,
      endTime: dto.endTime,
      isAvailable: dto.isAvailable,
    });

    return this.availabilityRepository.save(schedule);
  }

  async findMySchedule(
    providerId: number,
  ): Promise<ProviderAvailability[]> {
    return this.availabilityRepository.find({
      where: { providerId },
      order: { dayOfWeek: 'ASC' },
    });
  }

  async updateSchedule(
    providerId: number,
    scheduleId: number,
    dto: UpdateAvailabilityDto,
  ): Promise<ProviderAvailability> {
    const schedule = await this.availabilityRepository.findOne({
      where: {
        id: scheduleId,
        providerId,
      },
    });

    if (!schedule) {
      throw new NotFoundException('Availability schedule not found');
    }

    const updatedDay = dto.dayOfWeek ?? schedule.dayOfWeek;
    const updatedStart = dto.startTime ?? schedule.startTime;
    const updatedEnd = dto.endTime ?? schedule.endTime;

    this.validateWorkingHours(updatedStart, updatedEnd);

    if (dto.dayOfWeek !== undefined) {
      const duplicate = await this.availabilityRepository.findOne({
        where: {
          providerId,
          dayOfWeek: updatedDay,
        },
      });

      if (duplicate && duplicate.id !== schedule.id) {
        throw new ConflictException(
          'A schedule already exists for this day',
        );
      }
    }

    Object.assign(schedule, dto);

    return this.availabilityRepository.save(schedule);
  }

  async deleteSchedule(
    providerId: number,
    scheduleId: number,
  ): Promise<void> {
    const schedule = await this.availabilityRepository.findOne({
      where: {
        id: scheduleId,
        providerId,
      },
    });

    if (!schedule) {
      throw new NotFoundException('Availability schedule not found');
    }

    await this.availabilityRepository.remove(schedule);
  }

  // ── Date Exceptions ──────────────────────────────────────

  async createException(
    providerId: number,
    dto: CreateAvailabilityExceptionDto,
  ): Promise<AvailabilityException> {
    this.validateDate(dto.exceptionDate);

    if (dto.isUnavailable && (dto.startTime || dto.endTime)) {
      throw new BadRequestException(
        'A full-day closure cannot include working hours',
      );
    }

    if (!dto.isUnavailable) {
      if (Boolean(dto.startTime) !== Boolean(dto.endTime)) {
        throw new BadRequestException(
          'Both start time and end time are required for special hours',
        );
      }

      if (dto.startTime && dto.endTime) {
        this.validateWorkingHours(dto.startTime, dto.endTime);
      }
    }

    const existing = await this.exceptionsRepository.findOne({
      where: {
        providerId,
        exceptionDate: dto.exceptionDate,
      },
    });

    if (existing) {
      throw new ConflictException(
        'An availability exception already exists for this date',
      );
    }

    const exception = this.exceptionsRepository.create({
      providerId,
      exceptionDate: dto.exceptionDate,
      isUnavailable: dto.isUnavailable,
      startTime: dto.isUnavailable ? null : dto.startTime ?? null,
      endTime: dto.isUnavailable ? null : dto.endTime ?? null,
      reason: dto.reason ?? null,
    });

    return this.exceptionsRepository.save(exception);
  }

  async findMyExceptions(
    providerId: number,
  ): Promise<AvailabilityException[]> {
    return this.exceptionsRepository.find({
      where: { providerId },
      order: { exceptionDate: 'ASC' },
    });
  }

  async updateException(
    providerId: number,
    exceptionId: number,
    dto: UpdateAvailabilityExceptionDto,
  ): Promise<AvailabilityException> {
    const exception = await this.exceptionsRepository.findOne({
      where: {
        id: exceptionId,
        providerId,
      },
    });

    if (!exception) {
      throw new NotFoundException(
        'Availability exception not found',
      );
    }

    const updatedDate = dto.exceptionDate ?? exception.exceptionDate;
    this.validateDate(updatedDate);

    const duplicate = await this.exceptionsRepository.findOne({
      where: {
        providerId,
        exceptionDate: updatedDate,
      },
    });

    if (duplicate && duplicate.id !== exception.id) {
      throw new ConflictException(
        'An availability exception already exists for this date',
      );
    }

    const updatedIsUnavailable =
      dto.isUnavailable ?? exception.isUnavailable;

    const updatedStartTime =
      dto.startTime !== undefined
        ? dto.startTime
        : exception.startTime;

    const updatedEndTime =
      dto.endTime !== undefined
        ? dto.endTime
        : exception.endTime;

    if (updatedIsUnavailable) {
      if (dto.startTime !== undefined || dto.endTime !== undefined) {
        throw new BadRequestException(
          'A full-day closure cannot include working hours',
        );
      }

      exception.startTime = null;
      exception.endTime = null;
    } else {
      if (Boolean(updatedStartTime) !== Boolean(updatedEndTime)) {
        throw new BadRequestException(
          'Both start time and end time are required for special hours',
        );
      }

      if (updatedStartTime && updatedEndTime) {
        this.validateWorkingHours(
          updatedStartTime,
          updatedEndTime,
        );
      }

      exception.startTime = updatedStartTime;
      exception.endTime = updatedEndTime;
    }

    exception.exceptionDate = updatedDate;
    exception.isUnavailable = updatedIsUnavailable;

    if (dto.reason !== undefined) {
      exception.reason = dto.reason;
    }

    return this.exceptionsRepository.save(exception);
  }

  async deleteException(
    providerId: number,
    exceptionId: number,
  ): Promise<void> {
    const exception = await this.exceptionsRepository.findOne({
      where: {
        id: exceptionId,
        providerId,
      },
    });

    if (!exception) {
      throw new NotFoundException(
        'Availability exception not found',
      );
    }

    await this.exceptionsRepository.remove(exception);
  }

  // ── Explicit TimeSlot Management ─────────────────────────

  async createTimeSlot(
    providerId: number,
    dto: CreateTimeSlotDto,
  ): Promise<TimeSlot> {
    this.validateDate(dto.slotDate);
    this.validateWorkingHours(dto.startTime, dto.endTime);

    const slotDateTime = new Date(`${dto.slotDate}T${dto.startTime}:00`);
    if (slotDateTime <= new Date()) {
      throw new BadRequestException(
        'Time slots must be scheduled in the future',
      );
    }

    let departmentId: number | null = null;
    if (dto.serviceId) {
      const service = await this.servicesRepository.findOne({
        where: { id: dto.serviceId, providerId },
      });
      if (!service) {
        throw new NotFoundException('Service not found for this provider');
      }
      departmentId = service.departmentId;
    }

    const existing = await this.timeSlotsRepository.findOne({
      where: {
        providerId,
        slotDate: dto.slotDate,
        startTime: dto.startTime,
      },
    });

    if (existing) {
      throw new ConflictException(
        'A time slot already exists for this date and start time',
      );
    }

    const slot = this.timeSlotsRepository.create({
      providerId,
      departmentId,
      serviceId: dto.serviceId ?? null,
      slotDate: dto.slotDate,
      startTime: dto.startTime,
      endTime: dto.endTime,
      status: TimeSlotStatus.AVAILABLE,
    });

    return this.timeSlotsRepository.save(slot);
  }

  async findMyTimeSlots(providerId: number): Promise<TimeSlot[]> {
    return this.timeSlotsRepository.find({
      where: { providerId },
      order: { slotDate: 'ASC', startTime: 'ASC' },
    });
  }

  async updateTimeSlotStatus(
    providerId: number,
    slotId: number,
    status: TimeSlotStatus.AVAILABLE | TimeSlotStatus.UNAVAILABLE,
  ): Promise<TimeSlot> {
    const slot = await this.timeSlotsRepository.findOne({
      where: { id: slotId, providerId },
    });
    if (!slot) {
      throw new NotFoundException('Time slot not found');
    }
    if (
      slot.status === TimeSlotStatus.RESERVED ||
      slot.status === TimeSlotStatus.COMPLETED
    ) {
      throw new ConflictException(
        'Reserved or completed time slots cannot be toggled manually',
      );
    }
    slot.status = status;
    return this.timeSlotsRepository.save(slot);
  }

  async deleteTimeSlot(providerId: number, slotId: number): Promise<void> {
    const slot = await this.timeSlotsRepository.findOne({
      where: { id: slotId, providerId },
    });
    if (!slot) {
      throw new NotFoundException('Time slot not found');
    }
    if (
      slot.status === TimeSlotStatus.RESERVED ||
      slot.status === TimeSlotStatus.COMPLETED
    ) {
      throw new ConflictException(
        'Cannot delete a reserved or completed time slot',
      );
    }
    await this.timeSlotsRepository.remove(slot);
  }

  /**
   * Returns only future, open, unreserved TimeSlot records for a service.
   */
  async findPublicOpenTimeSlots(
    serviceId: number,
    date?: string,
  ): Promise<TimeSlot[]> {
    const service = await this.servicesRepository.findOne({
      where: { id: serviceId, isActive: true },
    });
    if (!service) {
      throw new NotFoundException('Active service not found');
    }

    const today = this.getTodayDate();
    const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();

    const slots = await this.timeSlotsRepository.find({
      where: {
        providerId: service.providerId,
        status: TimeSlotStatus.AVAILABLE,
        slotDate: date ? date : MoreThanOrEqual(today),
      },
      order: { slotDate: 'ASC', startTime: 'ASC' },
    });

    return slots.filter((slot) => {
      if (slot.serviceId && slot.serviceId !== service.id) {
        return false;
      }
      if (slot.slotDate < today) {
        return false;
      }
      if (slot.slotDate === today && this.timeToMinutes(slot.startTime) <= nowMinutes) {
        return false;
      }
      return true;
    });
  }

  // ── Combined Available HH:mm Slot Strings for Booking ────

  async getAvailableSlots(
    serviceId: number,
    date: string,
  ): Promise<string[]> {
    const parsedDate = this.validateDate(date);
    const today = this.getTodayDate();

    if (date < today) {
      return [];
    }

    const service = await this.servicesRepository.findOne({
      where: {
        id: serviceId,
        isActive: true,
      },
    });

    if (!service) {
      throw new NotFoundException('Active service not found');
    }

    if (
      !Number.isInteger(service.durationMinutes) ||
      service.durationMinutes <= 0
    ) {
      throw new BadRequestException('Service duration is invalid');
    }

    const existingBookings = await this.bookingsRepository.find({
      where: {
        providerId: service.providerId,
        bookingDate: date,
        status: In([BookingStatus.PENDING, BookingStatus.CONFIRMED]),
      },
      relations: {
        service: true,
      },
    });

    const explicitSlotsForDate = await this.timeSlotsRepository.find({
      where: {
        providerId: service.providerId,
        slotDate: date,
      },
      order: { startTime: 'ASC' },
    });

    const dayOfWeek = parsedDate.getDay();
    const schedule = await this.availabilityRepository.findOne({
      where: {
        providerId: service.providerId,
        dayOfWeek,
        isAvailable: true,
      },
    });

    const exception = await this.exceptionsRepository.findOne({
      where: {
        providerId: service.providerId,
        exceptionDate: date,
      },
    });

    if (exception?.isUnavailable) {
      return [];
    }

    const currentMinutes =
      new Date().getHours() * 60 + new Date().getMinutes();

    // If no weekly schedule exists, fall back to any explicit AVAILABLE TimeSlots.
    if (!schedule) {
      return explicitSlotsForDate
        .filter((slot) => {
          if (slot.status !== TimeSlotStatus.AVAILABLE) return false;
          const startMin = this.timeToMinutes(slot.startTime);
          if (date === today && startMin <= currentMinutes) return false;
          const endMin = startMin + service.durationMinutes;
          return !existingBookings.some((b) => {
            const bStart = this.timeToMinutes(b.bookingTime);
            const bEnd = bStart + b.service.durationMinutes;
            return startMin < bEnd && endMin > bStart;
          });
        })
        .map((s) => s.startTime);
    }

    let startTime = schedule.startTime;
    let endTime = schedule.endTime;

    if (exception && (exception.startTime || exception.endTime)) {
      if (!exception.startTime || !exception.endTime) {
        throw new BadRequestException(
          'Special availability must include both start and end times',
        );
      }
      this.validateWorkingHours(exception.startTime, exception.endTime);
      startTime = exception.startTime;
      endTime = exception.endTime;
    }

    const openingMinutes = this.timeToMinutes(startTime);
    const closingMinutes = this.timeToMinutes(endTime);

    const blockedTimes = new Set(
      explicitSlotsForDate
        .filter((s) => s.status !== TimeSlotStatus.AVAILABLE)
        .map((s) => s.startTime),
    );

    const availableSlots: string[] = [];
    const SLOT_INTERVAL_MINUTES = 15;

    for (
      let slotStart = openingMinutes;
      slotStart + service.durationMinutes <= closingMinutes;
      slotStart += SLOT_INTERVAL_MINUTES
    ) {
      const slotEnd = slotStart + service.durationMinutes;
      const hours = Math.floor(slotStart / 60);
      const minutes = slotStart % 60;
      const formattedTime =
        `${String(hours).padStart(2, '0')}:` +
        `${String(minutes).padStart(2, '0')}`;

      if (blockedTimes.has(formattedTime)) {
        continue;
      }

      const hasConflict = existingBookings.some((booking) => {
        const bookingStart = this.timeToMinutes(booking.bookingTime);
        const bookingEnd = bookingStart + booking.service.durationMinutes;
        return slotStart < bookingEnd && slotEnd > bookingStart;
      });

      if (!hasConflict) {
        if (date === today && slotStart <= currentMinutes) {
          continue;
        }
        availableSlots.push(formattedTime);
      }
    }

    return availableSlots;
  }
}
