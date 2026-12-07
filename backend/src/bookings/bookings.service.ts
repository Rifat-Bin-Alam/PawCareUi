import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';

import {
  Booking,
  BookingPaymentStatus,
  BookingStatus,
  CancellationRequestStatus,
  RefundStatus,
} from './entities/booking.entity';
import {
  RescheduleRequest,
  RescheduleRequestStatus,
} from './entities/reschedule-request.entity';
import {
  TimeSlot,
  TimeSlotStatus,
} from '../availability/entities/time-slot.entity';

import { CreateBookingDto } from './dto/create-booking.dto';
import { CreateRescheduleRequestDto } from './dto/reschedule.dto';
import { PetsService } from '../pets/pets.service';
import { ServicesService } from '../services/services.service';
import { User, UserRole } from '../users/entities/user.entity';

import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/entities/notification.entity';

import { AvailabilityService } from '../availability/availability.service';

@Injectable()
export class BookingsService {
  constructor(
    @InjectRepository(Booking)
    private readonly bookingsRepository: Repository<Booking>,

    @InjectRepository(RescheduleRequest)
    private readonly rescheduleRepository: Repository<RescheduleRequest>,

    @InjectRepository(TimeSlot)
    private readonly timeSlotsRepository: Repository<TimeSlot>,

    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,

    private readonly petsService: PetsService,
    private readonly servicesService: ServicesService,
    private readonly notificationsService: NotificationsService,
    private readonly availabilityService: AvailabilityService,
  ) {}

  private generateBookingRef(): string {
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
    return `BK-${datePart}-${rand}`;
  }

  private formatEndTime(startTime: string, durationMinutes: number): string {
    const [hours, minutes] = startTime.split(':').map(Number);
    const total = hours * 60 + minutes + durationMinutes;
    const endH = Math.floor(total / 60);
    const endM = total % 60;
    return `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
  }

  private sanitizeUser(user: User | null | undefined) {
    if (!user) return null;
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      role: user.role,
      specialty: user.specialty,
    };
  }

  private sanitizeBookingForViewer(
    booking: Booking,
    viewerRole?: UserRole,
  ): Booking {
    const isServiceStaff =
      viewerRole === UserRole.SERVICE_STAFF ||
      viewerRole === UserRole.SERVICE_PROVIDER;

    return {
      ...booking,
      // Service staff must never see clinical/medical notes.
      symptomSummary: isServiceStaff ? null : booking.symptomSummary,
      owner: booking.owner
        ? (this.sanitizeUser(booking.owner) as unknown as User)
        : booking.owner,
      provider: booking.provider
        ? (this.sanitizeUser(booking.provider) as unknown as User)
        : booking.provider,
      pet: booking.pet
        ? {
            ...booking.pet,
            medicalNotes: isServiceStaff ? null : booking.pet.medicalNotes,
          }
        : booking.pet,
    };
  }

  private async sendNotificationSafely(
    userId: number,
    title: string,
    message: string,
    type: NotificationType,
    bookingId: number,
  ): Promise<void> {
    try {
      const recipient = await this.usersRepository.findOne({
        where: { id: userId },
        select: { id: true, email: true },
      });
      await this.notificationsService.create(
        userId,
        title,
        message,
        type,
        bookingId,
        recipient?.email,
      );
    } catch (error) {
      console.error(
        `Failed to create notification for user ${userId}, booking ${bookingId}:`,
        error,
      );
    }
  }

  /**
   * Releases an associated time slot back to AVAILABLE inside a transaction
   * when an eligible booking is cancelled or declined.
   */
  private async releaseSlotInTransaction(
    manager: EntityManager,
    timeSlotId: number | null,
  ): Promise<void> {
    if (!timeSlotId) return;
    const slotRepo = manager.getRepository(TimeSlot);
    const slot = await slotRepo.findOne({ where: { id: timeSlotId } });
    if (slot && slot.status === TimeSlotStatus.RESERVED) {
      slot.status = TimeSlotStatus.AVAILABLE;
      await slotRepo.save(slot);
    }
  }

  // CREATE BOOKING WITH ATOMIC SLOT LOCKING
  async create(
    ownerId: number,
    dto: CreateBookingDto,
  ): Promise<Booking> {
    const pet = await this.petsService.findOne(dto.petId, ownerId);
    const service = await this.servicesService.findOne(dto.serviceId);

    // A replacement appointment must be explicitly linked to an
    // admin-approved cancellation owned by this pet owner.
    let originalBooking: Booking | null = null;
    if (dto.rebookedFromBookingId) {
      originalBooking = await this.bookingsRepository.findOne({
        where: { id: dto.rebookedFromBookingId, ownerId },
        relations: { service: true },
      });
      if (!originalBooking) {
        throw new NotFoundException('Original cancelled booking not found');
      }
      if (
        originalBooking.status !== BookingStatus.CANCELLED ||
        originalBooking.cancellationRequestStatus !==
          CancellationRequestStatus.APPROVED
      ) {
        throw new BadRequestException(
          'Only an admin-approved cancelled appointment can be rebooked',
        );
      }
      if (originalBooking.petId !== pet.id) {
        throw new BadRequestException(
          'A replacement appointment must be for the same pet',
        );
      }
      if (originalBooking.providerId === service.providerId) {
        throw new BadRequestException(
          'Choose a different veterinarian for the replacement appointment',
        );
      }
      if (
        originalBooking.service?.category !== 'VETERINARY' ||
        service.category !== 'VETERINARY'
      ) {
        throw new BadRequestException(
          'A cancelled veterinary appointment must be replaced with another veterinary service',
        );
      }
      if (originalBooking.refundStatus !== RefundStatus.NONE) {
        throw new ConflictException(
          'This appointment already has a refund request or refund decision',
        );
      }
      const existingReplacement = await this.bookingsRepository.findOne({
        where: { rebookedFromBookingId: originalBooking.id },
      });
      if (existingReplacement) {
        throw new ConflictException(
          'A replacement appointment has already been created for this cancellation',
        );
      }
    }

    if (service.providerId === ownerId) {
      throw new BadRequestException('You cannot book your own service');
    }

    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(dto.bookingTime)) {
      throw new BadRequestException('Booking time must use HH:mm format');
    }

    const requestedDate = new Date(`${dto.bookingDate}T${dto.bookingTime}:00`);

    if (Number.isNaN(requestedDate.getTime())) {
      throw new BadRequestException('Invalid booking date or time');
    }

    if (requestedDate <= new Date()) {
      throw new BadRequestException('Booking must be scheduled in the future');
    }

    const [hours, minutes] = dto.bookingTime.split(':').map(Number);
    const requestedStart = hours * 60 + minutes;
    const requestedEnd = requestedStart + service.durationMinutes;

    if (requestedEnd > 24 * 60) {
      throw new BadRequestException(
        'This service cannot be scheduled past midnight',
      );
    }

    // Recheck slot availability & conflicts inside the transaction
    // to prevent two customers from reserving the same slot.
    let savedBooking: Booking;
    try {
      savedBooking = await this.bookingsRepository.manager.transaction(
        async (manager) => {
          const bookingRepo = manager.getRepository(Booking);
          const slotRepo = manager.getRepository(TimeSlot);

          let resolvedSlot: TimeSlot | null = null;

          if (dto.timeSlotId) {
            resolvedSlot = await slotRepo.findOne({
              where: {
                id: dto.timeSlotId,
                providerId: service.providerId,
              },
            });

            if (!resolvedSlot) {
              throw new NotFoundException('Selected time slot was not found');
            }

            if (resolvedSlot.status !== TimeSlotStatus.AVAILABLE) {
              throw new ConflictException(
                'This time slot has already been reserved',
              );
            }
          } else {
            resolvedSlot = await slotRepo.findOne({
              where: {
                providerId: service.providerId,
                slotDate: dto.bookingDate,
                startTime: dto.bookingTime,
              },
            });

            if (resolvedSlot && resolvedSlot.status !== TimeSlotStatus.AVAILABLE) {
              throw new ConflictException(
                'This time slot is no longer available',
              );
            }
          }

          const effectiveDate = resolvedSlot?.slotDate ?? dto.bookingDate;
          const effectiveTime = resolvedSlot?.startTime ?? dto.bookingTime;

          // Recheck active overlapping bookings inside transaction first (409 Conflict).
          const existingBookings = await bookingRepo.find({
            where: [
              {
                providerId: service.providerId,
                bookingDate: effectiveDate,
                status: BookingStatus.PENDING,
              },
              {
                providerId: service.providerId,
                bookingDate: effectiveDate,
                status: BookingStatus.CONFIRMED,
              },
            ],
            relations: {
              service: true,
            },
          });

          const [effH, effM] = effectiveTime.split(':').map(Number);
          const effStart = effH * 60 + effM;
          const effEnd = effStart + service.durationMinutes;

          const hasConflict = existingBookings.some((existing) => {
            const [existingHours, existingMinutes] =
              existing.bookingTime.split(':').map(Number);
            const existingStart = existingHours * 60 + existingMinutes;
            const existingEnd =
              existingStart + existing.service.durationMinutes;
            return effStart < existingEnd && effEnd > existingStart;
          });

          if (hasConflict) {
            throw new ConflictException(
              'This provider already has a booking during that time',
            );
          }

          // Validate provider schedule/working hours when not using a pre-published TimeSlot.
          if (!dto.timeSlotId) {
            const availableSlots =
              await this.availabilityService.getAvailableSlots(
                service.id,
                dto.bookingDate,
              );

            if (!availableSlots.includes(dto.bookingTime)) {
              throw new BadRequestException(
                'The requested time is not available. Please select an available appointment slot.',
              );
            }
          }

          if (resolvedSlot) {
            resolvedSlot.status = TimeSlotStatus.RESERVED;
            resolvedSlot = await slotRepo.save(resolvedSlot);
          } else {
            resolvedSlot = await slotRepo.save(
              slotRepo.create({
                providerId: service.providerId,
                departmentId: service.departmentId,
                serviceId: service.id,
                slotDate: effectiveDate,
                startTime: effectiveTime,
                endTime: this.formatEndTime(
                  effectiveTime,
                  service.durationMinutes,
                ),
                status: TimeSlotStatus.RESERVED,
              }),
            );
          }

          const booking = bookingRepo.create({
            bookingRef: this.generateBookingRef(),
            ownerId,
            providerId: service.providerId,
            petId: pet.id,
            serviceId: service.id,
            departmentId: service.departmentId,
            timeSlotId: resolvedSlot.id,
            bookingDate: effectiveDate,
            bookingTime: effectiveTime,
            totalAmount: Number(service.price),
            advanceAmount: Number(service.advanceAmount ?? 0),
            paymentStatus: BookingPaymentStatus.UNPAID,
            notes: dto.notes?.trim() || null,
            symptomSummary: dto.symptomSummary?.trim() || null,
            status: BookingStatus.PENDING,
            rebookedFromBookingId: originalBooking?.id ?? null,
          });

          return bookingRepo.save(booking);
        },
      );
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.toLowerCase().includes('unique')
      ) {
        throw new ConflictException(
          'This time slot was just reserved by another customer',
        );
      }
      throw error;
    }

    // Send notification only after transaction commits.
    await this.sendNotificationSafely(
      savedBooking.providerId,
      'New Booking Request',
      `You have received a new booking request for ${service.name} on ${savedBooking.bookingDate} at ${savedBooking.bookingTime}.`,
      NotificationType.BOOKING_CREATED,
      savedBooking.id,
    );

    return savedBooking;
  }

  // GET OWNER BOOKINGS
  async findAllByOwner(ownerId: number): Promise<Booking[]> {
    const bookings = await this.bookingsRepository.find({
      where: { ownerId },
      relations: {
        pet: true,
        service: true,
        provider: true,
        department: true,
      },
      order: { createdAt: 'DESC' },
    });

    // Evaluate upcoming appointment reminders (within next 24h) cleanly
    const now = Date.now();
    for (const b of bookings) {
      if (b.status === BookingStatus.CONFIRMED) {
        const apptTime = new Date(`${b.bookingDate}T${b.bookingTime}:00`).getTime();
        const diffHours = (apptTime - now) / (1000 * 60 * 60);
        if (diffHours > 0 && diffHours <= 24) {
          // Non-blocking reminder check
          this.sendUpcomingReminderOnce(b).catch(() => undefined);
        }
      }
    }

    return bookings.map((b) =>
      this.sanitizeBookingForViewer(b, UserRole.PET_OWNER),
    );
  }

  private async sendUpcomingReminderOnce(booking: Booking): Promise<void> {
    const existing = await this.notificationsService.findAllByUser(
      booking.ownerId,
    );
    const alreadyReminded = existing.some(
      (n) =>
        n.bookingId === booking.id &&
        n.title === 'Upcoming Appointment Reminder',
    );
    if (!alreadyReminded) {
      await this.sendNotificationSafely(
        booking.ownerId,
        'Upcoming Appointment Reminder',
        `Reminder: ${booking.pet?.name ?? 'Your pet'} has an appointment for ${booking.service?.name ?? 'service'} on ${booking.bookingDate} at ${booking.bookingTime}.`,
        NotificationType.GENERAL,
        booking.id,
      );
    }
  }

  // GET PROVIDER / VET / STAFF BOOKINGS (enforcing medical note privacy for service staff)
  async findAllByProvider(
    providerId: number,
    viewerRole?: UserRole,
  ): Promise<Booking[]> {
    const bookings = await this.bookingsRepository.find({
      where: { providerId },
      relations: {
        pet: true,
        service: true,
        owner: true,
        department: true,
      },
      order: { createdAt: 'DESC' },
    });

    return bookings.map((b) => this.sanitizeBookingForViewer(b, viewerRole));
  }

  // GET ONE BOOKING DETAIL (ownership / assignment / admin verified)
  async findOneForUser(
    bookingId: number,
    userId: number,
    role: UserRole,
  ): Promise<Booking> {
    const booking = await this.bookingsRepository.findOne({
      where: { id: bookingId },
      relations: {
        pet: true,
        service: true,
        owner: true,
        provider: true,
        department: true,
      },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    const isAllowed =
      role === UserRole.ADMIN ||
      booking.ownerId === userId ||
      booking.providerId === userId;

    if (!isAllowed) {
      throw new ForbiddenException('You do not have access to this booking');
    }

    return this.sanitizeBookingForViewer(booking, role);
  }

  // GET ALL BOOKINGS FOR ADMIN
  async findAllForAdmin(): Promise<Booking[]> {
    const bookings = await this.bookingsRepository.find({
      relations: {
        pet: true,
        service: true,
        provider: true,
        owner: true,
        department: true,
      },
      order: { createdAt: 'DESC' },
    });

    return bookings.map((b) =>
      this.sanitizeBookingForViewer(b, UserRole.ADMIN),
    );
  }

  // PET OWNER CANCELS ELIGIBLE BOOKING AND RELEASES THE RESERVED SLOT
  async cancelByOwner(
    bookingId: number,
    ownerId: number,
    reason?: string,
  ): Promise<Booking> {
    const savedBooking = await this.bookingsRepository.manager.transaction(
      async (manager) => {
        const bookingRepo = manager.getRepository(Booking);
        const booking = await bookingRepo.findOne({
          where: { id: bookingId, ownerId },
        });

        if (!booking) {
          throw new NotFoundException('Booking not found');
        }

        if (
          booking.status !== BookingStatus.PENDING &&
          booking.status !== BookingStatus.CONFIRMED
        ) {
          throw new BadRequestException(
            'Only pending or confirmed bookings can be cancelled',
          );
        }

        const scheduledAt = new Date(
          `${booking.bookingDate}T${booking.bookingTime}:00`,
        );
        if (scheduledAt <= new Date()) {
          throw new BadRequestException(
            'Past or ongoing appointments cannot be cancelled',
          );
        }

        booking.status = BookingStatus.CANCELLED;
        booking.cancelledBy = ownerId;
        booking.cancelledAt = new Date();
        booking.cancellationReason =
          reason?.trim() || 'Cancelled by pet owner';

        await this.releaseSlotInTransaction(manager, booking.timeSlotId);
        return bookingRepo.save(booking);
      },
    );

    await this.sendNotificationSafely(
      savedBooking.providerId,
      'Booking Cancelled by Owner',
      `Booking ${savedBooking.bookingRef || '#' + savedBooking.id} on ${savedBooking.bookingDate} at ${savedBooking.bookingTime} has been cancelled and the slot is open again.`,
      NotificationType.BOOKING_CANCELLED,
      savedBooking.id,
    );

    await this.sendNotificationSafely(
      savedBooking.ownerId,
      'Booking Cancelled',
      `Your booking ${savedBooking.bookingRef || '#' + savedBooking.id} has been cancelled and the time slot was released.`,
      NotificationType.BOOKING_CANCELLED,
      savedBooking.id,
    );

    return savedBooking;
  }

  // UPDATE BOOKING STATUS (Provider / Vet / Service Staff)
  async updateStatus(
    bookingId: number,
    providerId: number,
    status: BookingStatus,
  ): Promise<Booking> {
    const savedBooking = await this.bookingsRepository.manager.transaction(
      async (manager) => {
        const bookingRepo = manager.getRepository(Booking);
        const slotRepo = manager.getRepository(TimeSlot);

        const booking = await bookingRepo.findOne({
          where: {
            id: bookingId,
            providerId,
          },
        });

        if (!booking) {
          throw new NotFoundException('Booking not found');
        }

        const allowedTransitions: Record<BookingStatus, BookingStatus[]> = {
          [BookingStatus.PENDING]: [
            BookingStatus.CONFIRMED,
            BookingStatus.REJECTED,
            BookingStatus.CANCELLED,
          ],
          [BookingStatus.CONFIRMED]: [
            BookingStatus.COMPLETED,
            BookingStatus.CANCELLED,
          ],
          [BookingStatus.REJECTED]: [],
          [BookingStatus.CANCELLED]: [],
          [BookingStatus.COMPLETED]: [],
        };

        if (!allowedTransitions[booking.status].includes(status)) {
          throw new BadRequestException(
            `Cannot change booking status from ${booking.status} to ${status}`,
          );
        }

        booking.status = status;

        if (
          status === BookingStatus.REJECTED ||
          status === BookingStatus.CANCELLED
        ) {
          if (status === BookingStatus.CANCELLED) {
            booking.cancelledBy = providerId;
            booking.cancelledAt = new Date();
          }
          await this.releaseSlotInTransaction(manager, booking.timeSlotId);
        } else if (status === BookingStatus.COMPLETED && booking.timeSlotId) {
          const slot = await slotRepo.findOne({
            where: { id: booking.timeSlotId },
          });
          if (slot) {
            slot.status = TimeSlotStatus.COMPLETED;
            await slotRepo.save(slot);
          }
        }

        return bookingRepo.save(booking);
      },
    );

    if (status === BookingStatus.CONFIRMED) {
      await this.sendNotificationSafely(
        savedBooking.ownerId,
        'Booking Confirmed',
        `Your booking ${savedBooking.bookingRef || '#' + savedBooking.id} has been confirmed.`,
        NotificationType.BOOKING_CONFIRMED,
        savedBooking.id,
      );
    } else if (status === BookingStatus.REJECTED) {
      await this.sendNotificationSafely(
        savedBooking.ownerId,
        'Booking Declined',
        `Your booking request ${savedBooking.bookingRef || '#' + savedBooking.id} has been declined and the slot released.`,
        NotificationType.BOOKING_REJECTED,
        savedBooking.id,
      );
    } else if (status === BookingStatus.CANCELLED) {
      await this.sendNotificationSafely(
        savedBooking.ownerId,
        'Booking Cancelled',
        `Your booking ${savedBooking.bookingRef || '#' + savedBooking.id} was cancelled by the provider.`,
        NotificationType.BOOKING_CANCELLED,
        savedBooking.id,
      );
    } else if (status === BookingStatus.COMPLETED) {
      await this.sendNotificationSafely(
        savedBooking.ownerId,
        'Booking Completed',
        `Your appointment ${savedBooking.bookingRef || '#' + savedBooking.id} is complete. You can now leave a review!`,
        NotificationType.BOOKING_COMPLETED,
        savedBooking.id,
      );
    }

    return savedBooking;
  }

  // ── Reschedule Requests ───────────────────────────────────

  async createRescheduleRequest(
    bookingId: number,
    ownerId: number,
    dto: CreateRescheduleRequestDto,
  ): Promise<RescheduleRequest> {
    const booking = await this.bookingsRepository.findOne({
      where: { id: bookingId, ownerId },
      relations: { service: true },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (
      booking.status !== BookingStatus.PENDING &&
      booking.status !== BookingStatus.CONFIRMED
    ) {
      throw new BadRequestException(
        'Only pending or confirmed bookings can be rescheduled',
      );
    }

    const existingPending = await this.rescheduleRepository.findOne({
      where: { bookingId, status: RescheduleRequestStatus.PENDING },
    });
    if (existingPending) {
      throw new ConflictException(
        'A pending reschedule request already exists for this booking',
      );
    }

    const requestedAt = new Date(
      `${dto.requestedDate}T${dto.requestedTime}:00`,
    );
    if (Number.isNaN(requestedAt.getTime()) || requestedAt <= new Date()) {
      throw new BadRequestException(
        'Rescheduled date and time must be in the future',
      );
    }

    const availableSlots = await this.availabilityService.getAvailableSlots(
      booking.serviceId,
      dto.requestedDate,
    );
    if (!availableSlots.includes(dto.requestedTime)) {
      throw new ConflictException(
        'The requested new time slot is not available',
      );
    }

    const requestRecord = await this.rescheduleRepository.save(
      this.rescheduleRepository.create({
        bookingId: booking.id,
        requestedById: ownerId,
        newTimeSlotId: dto.newTimeSlotId ?? null,
        requestedDate: dto.requestedDate,
        requestedTime: dto.requestedTime,
        reason: dto.reason?.trim() || null,
        status: RescheduleRequestStatus.PENDING,
      }),
    );

    await this.sendNotificationSafely(
      booking.providerId,
      'Reschedule Request Received',
      `Owner requested to move booking ${booking.bookingRef || '#' + booking.id} to ${dto.requestedDate} at ${dto.requestedTime}.`,
      NotificationType.GENERAL,
      booking.id,
    );

    return requestRecord;
  }

  async findRescheduleRequestsForUser(
    userId: number,
    role: UserRole,
  ): Promise<RescheduleRequest[]> {
    const all = await this.rescheduleRepository.find({
      relations: {
        booking: {
          service: true,
          pet: true,
          owner: true,
          provider: true,
        },
      },
      order: { createdAt: 'DESC' },
    });

    if (role === UserRole.ADMIN) {
      return all;
    }

    if (role === UserRole.PET_OWNER) {
      return all.filter((r) => r.requestedById === userId);
    }

    return all.filter((r) => r.booking?.providerId === userId);
  }

  async reviewRescheduleRequest(
    requestId: number,
    reviewerId: number,
    reviewerRole: UserRole,
    decision: 'APPROVE' | 'REJECT',
    note?: string,
  ): Promise<RescheduleRequest> {
    const result = await this.bookingsRepository.manager.transaction(
      async (manager) => {
        const reqRepo = manager.getRepository(RescheduleRequest);
        const bookingRepo = manager.getRepository(Booking);
        const slotRepo = manager.getRepository(TimeSlot);

        const resReq = await reqRepo.findOne({
          where: { id: requestId },
          relations: { booking: { service: true } },
        });

        if (!resReq) {
          throw new NotFoundException('Reschedule request not found');
        }

        if (
          reviewerRole !== UserRole.ADMIN &&
          resReq.booking.providerId !== reviewerId
        ) {
          throw new ForbiddenException(
            'You are not authorized to review this reschedule request',
          );
        }

        if (resReq.status !== RescheduleRequestStatus.PENDING) {
          throw new ConflictException(
            'This reschedule request has already been reviewed',
          );
        }

        resReq.reviewedById = reviewerId;
        resReq.reviewNote = note?.trim() || null;
        resReq.reviewedAt = new Date();

        if (decision === 'REJECT') {
          resReq.status = RescheduleRequestStatus.REJECTED;
          return reqRepo.save(resReq);
        }

        const booking = resReq.booking;
        if (
          booking.status !== BookingStatus.PENDING &&
          booking.status !== BookingStatus.CONFIRMED
        ) {
          throw new BadRequestException(
            'Booking is no longer eligible for rescheduling',
          );
        }

        // Recheck conflict on the target date/time inside transaction
        const [reqH, reqM] = resReq.requestedTime.split(':').map(Number);
        const reqStart = reqH * 60 + reqM;
        const reqEnd = reqStart + booking.service.durationMinutes;

        const existingBookings = await bookingRepo.find({
          where: [
            {
              providerId: booking.providerId,
              bookingDate: resReq.requestedDate,
              status: BookingStatus.PENDING,
            },
            {
              providerId: booking.providerId,
              bookingDate: resReq.requestedDate,
              status: BookingStatus.CONFIRMED,
            },
          ],
          relations: { service: true },
        });

        const hasConflict = existingBookings.some((b) => {
          if (b.id === booking.id) return false;
          const [bH, bM] = b.bookingTime.split(':').map(Number);
          const bStart = bH * 60 + bM;
          const bEnd = bStart + b.service.durationMinutes;
          return reqStart < bEnd && reqEnd > bStart;
        });

        if (hasConflict) {
          throw new ConflictException(
            'Target time slot is no longer available for rescheduling',
          );
        }

        // Release old slot and reserve new slot
        await this.releaseSlotInTransaction(manager, booking.timeSlotId);

        let newSlot = await slotRepo.findOne({
          where: {
            providerId: booking.providerId,
            slotDate: resReq.requestedDate,
            startTime: resReq.requestedTime,
          },
        });

        if (newSlot) {
          if (newSlot.status !== TimeSlotStatus.AVAILABLE) {
            throw new ConflictException('Target time slot is already reserved');
          }
          newSlot.status = TimeSlotStatus.RESERVED;
          newSlot = await slotRepo.save(newSlot);
        } else {
          newSlot = await slotRepo.save(
            slotRepo.create({
              providerId: booking.providerId,
              departmentId: booking.departmentId,
              serviceId: booking.serviceId,
              slotDate: resReq.requestedDate,
              startTime: resReq.requestedTime,
              endTime: this.formatEndTime(
                resReq.requestedTime,
                booking.service.durationMinutes,
              ),
              status: TimeSlotStatus.RESERVED,
            }),
          );
        }

        booking.bookingDate = resReq.requestedDate;
        booking.bookingTime = resReq.requestedTime;
        booking.timeSlotId = newSlot.id;
        await bookingRepo.save(booking);

        resReq.newTimeSlotId = newSlot.id;
        resReq.status = RescheduleRequestStatus.APPROVED;
        return reqRepo.save(resReq);
      },
    );

    await this.sendNotificationSafely(
      result.requestedById,
      decision === 'APPROVE'
        ? 'Reschedule Approved'
        : 'Reschedule Declined',
      decision === 'APPROVE'
        ? `Your appointment has been rescheduled to ${result.requestedDate} at ${result.requestedTime}.`
        : `Your reschedule request for ${result.requestedDate} at ${result.requestedTime} was declined.`,
      NotificationType.GENERAL,
      result.bookingId,
    );

    return result;
  }

  // REQUEST BOOKING CANCELLATION (provider asks admin)
  async requestCancellation(
    bookingId: number,
    providerId: number,
    reason: string,
  ): Promise<Booking> {
    const booking = await this.bookingsRepository.findOne({
      where: {
        id: bookingId,
        providerId,
      },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.status !== BookingStatus.CONFIRMED) {
      throw new BadRequestException(
        'Only confirmed bookings can have a cancellation request',
      );
    }

    if (
      booking.cancellationRequestStatus ===
      CancellationRequestStatus.REQUESTED
    ) {
      throw new ConflictException(
        'A cancellation request is already awaiting admin review',
      );
    }

    if (
      booking.cancellationRequestStatus ===
      CancellationRequestStatus.APPROVED
    ) {
      throw new ConflictException(
        'This booking has already been approved for cancellation',
      );
    }

    if (!reason?.trim()) {
      throw new BadRequestException('A cancellation reason is required');
    }

    booking.cancellationRequestStatus = CancellationRequestStatus.REQUESTED;
    booking.cancellationReason = reason.trim();
    booking.cancellationAdminNote = null;
    booking.cancellationRequestedAt = new Date();
    booking.cancellationReviewedAt = null;
    booking.cancellationReviewedBy = null;

    const savedBooking = await this.bookingsRepository.save(booking);

    const activeAdmins = await this.usersRepository.find({
      where: {
        role: UserRole.ADMIN,
        isActive: true,
      },
      select: {
        id: true,
      },
    });

    await Promise.all(
      activeAdmins.map((admin) =>
        this.sendNotificationSafely(
          admin.id,
          'Cancellation Request Requires Review',
          `A provider has requested cancellation of booking #${savedBooking.id}. Reason: ${savedBooking.cancellationReason}`,
          NotificationType.CANCELLATION_REQUESTED,
          savedBooking.id,
        ),
      ),
    );

    return savedBooking;
  }

  // ADMIN REVIEWS CANCELLATION
  async reviewCancellation(
    bookingId: number,
    adminId: number,
    decision: 'APPROVE' | 'REJECT',
    note?: string,
  ): Promise<Booking> {
    const savedBooking = await this.bookingsRepository.manager.transaction(
      async (manager) => {
        const bookingRepo = manager.getRepository(Booking);
        const booking = await bookingRepo.findOne({
          where: { id: bookingId },
        });

        if (!booking) {
          throw new NotFoundException('Booking not found');
        }

        if (
          booking.cancellationRequestStatus !==
          CancellationRequestStatus.REQUESTED
        ) {
          throw new BadRequestException(
            'This booking has no pending cancellation request',
          );
        }

        booking.cancellationRequestStatus =
          decision === 'APPROVE'
            ? CancellationRequestStatus.APPROVED
            : CancellationRequestStatus.REJECTED;

        booking.cancellationAdminNote = note?.trim() || null;
        booking.cancellationReviewedBy = adminId;
        booking.cancellationReviewedAt = new Date();

        if (decision === 'APPROVE') {
          booking.status = BookingStatus.CANCELLED;
          booking.cancelledBy = adminId;
          booking.cancelledAt = new Date();
          await this.releaseSlotInTransaction(manager, booking.timeSlotId);
        }

        return bookingRepo.save(booking);
      },
    );

    await this.sendNotificationSafely(
      savedBooking.ownerId,
      decision === 'APPROVE'
        ? 'Cancellation Approved'
        : 'Cancellation Rejected',
      decision === 'APPROVE'
        ? 'Your booking cancellation request has been approved.'
        : 'Your booking cancellation request has been rejected.',
      decision === 'APPROVE'
        ? NotificationType.BOOKING_CANCELLED
        : NotificationType.CANCELLATION_REJECTED,
      savedBooking.id,
    );

    return savedBooking;
  }

  // OWNER REQUESTS REFUND
  async requestRefund(
    bookingId: number,
    ownerId: number,
    reason: string,
  ): Promise<Booking> {
    const booking = await this.bookingsRepository.findOne({
      where: {
        id: bookingId,
        ownerId,
      },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (
      booking.status !== BookingStatus.CANCELLED ||
      booking.cancellationRequestStatus !==
        CancellationRequestStatus.APPROVED
    ) {
      throw new BadRequestException(
        'A refund can only be requested for a booking cancelled with admin approval',
      );
    }

    if (booking.refundStatus !== RefundStatus.NONE) {
      throw new ConflictException(
        'A refund request has already been submitted for this booking',
      );
    }

    const replacementBooking = await this.bookingsRepository.findOne({
      where: { rebookedFromBookingId: booking.id },
    });
    if (replacementBooking) {
      throw new ConflictException(
        'This cancelled appointment has already been used for a replacement booking and cannot also be refunded',
      );
    }

    if (!reason?.trim()) {
      throw new BadRequestException('A refund reason is required');
    }

    booking.refundStatus = RefundStatus.REQUESTED;
    booking.refundReason = reason.trim();
    booking.refundRequestedAt = new Date();

    const savedBooking = await this.bookingsRepository.save(booking);

    await this.sendNotificationSafely(
      savedBooking.ownerId,
      'Refund Request Submitted',
      `Your refund request for booking #${savedBooking.id} has been submitted and is awaiting admin review.`,
      NotificationType.REFUND_UPDATED,
      savedBooking.id,
    );

    return savedBooking;
  }

  // ADMIN REVIEWS REFUND
  async reviewRefund(
    bookingId: number,
    adminId: number,
    decision: 'APPROVE' | 'REJECT',
    note?: string,
  ): Promise<Booking> {
    const booking = await this.bookingsRepository.findOne({
      where: { id: bookingId },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.refundStatus !== RefundStatus.REQUESTED) {
      throw new BadRequestException(
        'This booking has no pending refund request',
      );
    }

    booking.refundStatus =
      decision === 'APPROVE'
        ? RefundStatus.APPROVED
        : RefundStatus.REJECTED;

    booking.refundAdminNote = note?.trim() || null;
    booking.refundReviewedBy = adminId;
    booking.refundReviewedAt = new Date();

    const savedBooking = await this.bookingsRepository.save(booking);

    await this.sendNotificationSafely(
      savedBooking.ownerId,
      decision === 'APPROVE' ? 'Refund Approved' : 'Refund Rejected',
      decision === 'APPROVE'
        ? `Your refund request for booking #${savedBooking.id} has been approved.`
        : `Your refund request for booking #${savedBooking.id} has been rejected.`,
      NotificationType.REFUND_UPDATED,
      savedBooking.id,
    );

    return savedBooking;
  }

  // ADMIN PROCESSES REFUND
  async processRefund(
    bookingId: number,
    transactionReference: string,
  ): Promise<Booking> {
    const booking = await this.bookingsRepository.findOne({
      where: { id: bookingId },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.refundStatus !== RefundStatus.APPROVED) {
      throw new BadRequestException(
        'Only an approved refund can be marked as processed',
      );
    }

    if (!transactionReference?.trim()) {
      throw new BadRequestException(
        'A payment transaction reference is required',
      );
    }

    booking.refundStatus = RefundStatus.PROCESSED;
    booking.refundTransactionReference = transactionReference.trim();
    booking.refundProcessedAt = new Date();

    const savedBooking = await this.bookingsRepository.save(booking);

    await this.sendNotificationSafely(
      savedBooking.ownerId,
      'Refund Processed',
      `Your refund for booking #${savedBooking.id} has been marked as processed. Transaction reference: ${savedBooking.refundTransactionReference}.`,
      NotificationType.REFUND_UPDATED,
      savedBooking.id,
    );

    return savedBooking;
  }
}
