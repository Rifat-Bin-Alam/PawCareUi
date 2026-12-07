import {
  Injectable,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';

import {
  Booking,
  BookingStatus,
} from '../bookings/entities/booking.entity';
import { Pet } from '../pets/entities/pet.entity';
import { ServiceCategory } from '../services/entities/service.entity';
import { User, UserRole } from '../users/entities/user.entity';
import {
  TimeSlot,
  TimeSlotStatus,
} from '../availability/entities/time-slot.entity';

import { MedicalRecord } from './entities/medical-record.entity';
import { CreateMedicalRecordDto } from './dto/create-medical-record.dto';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/entities/notification.entity';

@Injectable()
export class MedicalRecordsService {
  constructor(
    @InjectRepository(MedicalRecord)
    private readonly recordsRepository: Repository<MedicalRecord>,

    @InjectRepository(Booking)
    private readonly bookingsRepository: Repository<Booking>,

    @InjectRepository(Pet)
    private readonly petsRepository: Repository<Pet>,

    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,

    private readonly notificationsService: NotificationsService,
  ) {}

  async create(
    veterinarianId: number,
    dto: CreateMedicalRecordDto,
  ): Promise<MedicalRecord> {
    const veterinarian = await this.usersRepository.findOne({
      where: {
        id: veterinarianId,
        role: UserRole.VETERINARIAN,
        isActive: true,
      },
    });

    if (!veterinarian) {
      throw new ForbiddenException(
        'Only an active veterinarian can create medical records',
      );
    }

    const booking = await this.bookingsRepository.findOne({
      where: {
        id: dto.bookingId,
        providerId: veterinarianId,
      },
      relations: {
        service: true,
        pet: true,
      },
    });

    if (!booking) {
      throw new NotFoundException(
        'Booking not found or not assigned to you',
      );
    }

    if (
      booking.status !== BookingStatus.CONFIRMED &&
      booking.status !== BookingStatus.COMPLETED
    ) {
      throw new BadRequestException(
        'Medical records can only be recorded for confirmed or completed veterinary appointments',
      );
    }

    if (
      booking.service.category !== ServiceCategory.VETERINARY &&
      booking.service.category !== ServiceCategory.WELLNESS
    ) {
      throw new BadRequestException(
        'Medical records can only be created for veterinary services',
      );
    }

    const existingRecord = await this.recordsRepository.findOne({
      where: { bookingId: booking.id },
    });

    if (existingRecord) {
      throw new ConflictException(
        'A medical record already exists for this booking',
      );
    }

    const examNotes = (dto.examinationNotes ?? dto.diagnosis ?? '').trim();
    const careAdvice = (dto.followUpAdvice ?? dto.treatment ?? '').trim();

    if (!examNotes && !dto.diagnosis?.trim()) {
      throw new BadRequestException(
        'Examination notes or diagnosis are required',
      );
    }

    const examDate =
      dto.examinationDate || new Date().toISOString().slice(0, 10);

    if (examDate > new Date().toISOString().slice(0, 10)) {
      throw new BadRequestException(
        'Examination date cannot be in the future',
      );
    }

    if (dto.followUpDate && dto.followUpDate < examDate) {
      throw new BadRequestException(
        'Follow-up date cannot be earlier than the examination date',
      );
    }

    let savedRecord: MedicalRecord;
    try {
      savedRecord = await this.recordsRepository.manager.transaction(
        async (manager) => {
          const recordRepo = manager.getRepository(MedicalRecord);
          const bookingRepo = manager.getRepository(Booking);
          const petRepo = manager.getRepository(Pet);
          const slotRepo = manager.getRepository(TimeSlot);

          const record = await recordRepo.save(
            recordRepo.create({
              bookingId: booking.id,
              petId: booking.petId,
              veterinarianId,
              diagnosis: (dto.diagnosis ?? examNotes).trim(),
              treatment: (dto.treatment ?? careAdvice ?? examNotes).trim(),
              examinationNotes: examNotes || null,
              prescription: dto.prescription?.trim() || null,
              followUpAdvice: careAdvice || null,
              followUpDate: dto.followUpDate || null,
              petHealthStatus: dto.petHealthStatus?.trim() || null,
              simplifiedSummary: dto.simplifiedSummary?.trim() || null,
              examinationDate: examDate,
            }),
          );

          // Automatically complete confirmed appointment & slot when clinical notes are saved.
          if (booking.status === BookingStatus.CONFIRMED) {
            booking.status = BookingStatus.COMPLETED;
            await bookingRepo.save(booking);

            if (booking.timeSlotId) {
              const slot = await slotRepo.findOne({
                where: { id: booking.timeSlotId },
              });
              if (slot) {
                slot.status = TimeSlotStatus.COMPLETED;
                await slotRepo.save(slot);
              }
            }
          }

          if (dto.petHealthStatus && booking.pet) {
            booking.pet.healthStatus = dto.petHealthStatus.trim();
            await petRepo.save(booking.pet);
          }

          return record;
        },
      );
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.toLowerCase().includes('unique')
      ) {
        throw new ConflictException(
          'A medical record already exists for this booking',
        );
      }
      throw error;
    }

    try {
      await this.notificationsService.create(
        booking.ownerId,
        'Veterinary Visit Record Added',
        `Dr. ${veterinarian.fullName} completed ${booking.pet?.name ?? 'your pet'}'s checkup and saved visit notes.`,
        NotificationType.BOOKING_COMPLETED,
        booking.id,
      );
    } catch {
      // Non-blocking notification
    }

    return savedRecord;
  }

  async findAllByOwner(ownerId: number) {
    const pets = await this.petsRepository.find({
      where: { ownerId },
      select: { id: true },
    });

    if (pets.length === 0) {
      return [];
    }

    const petIds = pets.map((p) => p.id);
    const records = await this.recordsRepository.find({
      where: { petId: In(petIds) },
      relations: {
        pet: true,
        veterinarian: true,
        booking: {
          service: true,
        },
      },
      order: {
        examinationDate: 'DESC',
        createdAt: 'DESC',
      },
    });

    return records.map((record) => ({
      ...record,
      veterinarian: record.veterinarian
        ? {
            id: record.veterinarian.id,
            fullName: record.veterinarian.fullName,
            specialty: record.veterinarian.specialty,
          }
        : null,
    }));
  }

  async findAllByPetForUser(
    petId: number,
    requesterId: number,
    requesterRole: UserRole,
  ) {
    const pet = await this.petsRepository.findOne({
      where: { id: petId },
    });

    if (!pet) {
      throw new NotFoundException('Pet not found');
    }

    if (requesterRole === UserRole.PET_OWNER) {
      if (pet.ownerId !== requesterId) {
        throw new ForbiddenException(
          'You do not have access to this pet’s medical records',
        );
      }
    } else if (requesterRole === UserRole.VETERINARIAN) {
      const assigned = await this.bookingsRepository.findOne({
        where: { petId, providerId: requesterId },
      });
      if (!assigned) {
        throw new ForbiddenException(
          'You can only view medical history of pets booked with you',
        );
      }
    } else {
      throw new ForbiddenException(
        'Medical records are restricted to the pet owner and assigned veterinarian',
      );
    }

    const records = await this.recordsRepository.find({
      where: { petId },
      relations: {
        veterinarian: true,
        booking: { service: true },
      },
      order: {
        examinationDate: 'DESC',
        createdAt: 'DESC',
      },
    });

    // Never expose the veterinarian's password through a relation.
    return records.map((record) => ({
      ...record,
      veterinarian: {
        id: record.veterinarian.id,
        fullName: record.veterinarian.fullName,
        specialty: record.veterinarian.specialty,
      } as User,
    }));
  }

  async findAllByVeterinarian(veterinarianId: number) {
    const records = await this.recordsRepository.find({
      where: { veterinarianId },
      relations: {
        pet: true,
        booking: {
          service: true,
          owner: true,
        },
      },
      order: {
        examinationDate: 'DESC',
        createdAt: 'DESC',
      },
    });

    return records.map((r) => ({
      ...r,
      booking: r.booking
        ? {
            ...r.booking,
            owner: r.booking.owner
              ? {
                  id: r.booking.owner.id,
                  fullName: r.booking.owner.fullName,
                  phone: r.booking.owner.phone,
                }
              : null,
          }
        : null,
    }));
  }

  /**
   * Returns all assigned pets for the veterinarian along with their basic profile
   * and chronological prior veterinary visit history.
   */
  async findAssignedPatientsForVet(veterinarianId: number) {
    const bookings = await this.bookingsRepository.find({
      where: { providerId: veterinarianId },
      relations: {
        pet: true,
        owner: true,
        service: true,
      },
      order: { bookingDate: 'DESC', bookingTime: 'DESC' },
    });

    const petMap = new Map<
      number,
      {
        pet: Pet;
        owner: { id: number; fullName: string; phone: string } | null;
        bookings: Array<{
          id: number;
          bookingRef: string | null;
          bookingDate: string;
          bookingTime: string;
          status: BookingStatus;
          serviceName: string;
          symptomSummary: string | null;
        }>;
      }
    >();

    for (const b of bookings) {
      if (!b.pet) continue;
      if (!petMap.has(b.pet.id)) {
        petMap.set(b.pet.id, {
          pet: b.pet,
          owner: b.owner
            ? {
                id: b.owner.id,
                fullName: b.owner.fullName,
                phone: b.owner.phone,
              }
            : null,
          bookings: [],
        });
      }
      petMap.get(b.pet.id)!.bookings.push({
        id: b.id,
        bookingRef: b.bookingRef,
        bookingDate: b.bookingDate,
        bookingTime: b.bookingTime,
        status: b.status,
        serviceName: b.service?.name ?? 'Veterinary Checkup',
        symptomSummary: b.symptomSummary,
      });
    }

    const petIds = Array.from(petMap.keys());
    const allRecords =
      petIds.length > 0
        ? await this.recordsRepository.find({
            where: { petId: In(petIds) },
            relations: { veterinarian: true },
            order: { examinationDate: 'DESC', createdAt: 'DESC' },
          })
        : [];

    return Array.from(petMap.values()).map((entry) => ({
      ...entry,
      medicalRecords: allRecords
        .filter((r) => r.petId === entry.pet.id)
        .map((r) => ({
          ...r,
          veterinarian: r.veterinarian
            ? { id: r.veterinarian.id, fullName: r.veterinarian.fullName }
            : null,
        })),
    }));
  }
}
