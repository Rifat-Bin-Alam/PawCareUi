import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Pet, WeightUnit } from './entities/pet.entity';
import { Booking } from '../bookings/entities/booking.entity';
import { MedicalRecord } from '../medical-records/entities/medical-record.entity';
import { UserRole } from '../users/entities/user.entity';
import { CreatePetDto } from './dto/create-pet.dto';

@Injectable()
export class PetsService {
  constructor(
    @InjectRepository(Pet)
    private readonly petsRepository: Repository<Pet>,
    @InjectRepository(Booking)
    private readonly bookingsRepository: Repository<Booking>,
    @InjectRepository(MedicalRecord)
    private readonly medicalRecordsRepository: Repository<MedicalRecord>,
  ) {}

  private validateWeight(
    weight: number | null | undefined,
    unit: WeightUnit,
  ): void {
    if (weight === null || weight === undefined) {
      return;
    }

    const maxWeight = unit === WeightUnit.GRAMS ? 500000 : 500;

    if (weight < 0.01 || weight > maxWeight) {
      throw new BadRequestException(
        `Weight must be between 0.01 and ${maxWeight} ${unit}.`,
      );
    }
  }

  async create(ownerId: number, dto: CreatePetDto): Promise<Pet> {
    const weightUnit = dto.weightUnit ?? WeightUnit.KILOGRAMS;

    this.validateWeight(dto.weight, weightUnit);

    const pet = this.petsRepository.create({
      ...dto,
      weightUnit,
      ownerId,
    });

    return this.petsRepository.save(pet);
  }

  async findAllByOwner(ownerId: number): Promise<Pet[]> {
    return this.petsRepository.find({
      where: { ownerId },
      order: { createdAt: 'DESC' },
    });
  }

  // Only the owner of this pet can fetch or modify its profile.
  async findOne(id: number, ownerId: number): Promise<Pet> {
    const pet = await this.petsRepository.findOne({
      where: { id, ownerId },
    });

    if (!pet) {
      throw new NotFoundException('Pet not found');
    }

    return pet;
  }

  async update(
    id: number,
    ownerId: number,
    dto: Partial<CreatePetDto>,
  ): Promise<Pet> {
    const pet = await this.findOne(id, ownerId);

    const effectiveWeight =
      dto.weight !== undefined ? dto.weight : pet.weight;

    const effectiveUnit = dto.weightUnit ?? pet.weightUnit;

    this.validateWeight(effectiveWeight, effectiveUnit);

    Object.assign(pet, dto);

    return this.petsRepository.save(pet);
  }

  async updatePhoto(
    id: number,
    ownerId: number,
    photoUrl: string,
  ): Promise<Pet> {
    const pet = await this.findOne(id, ownerId);
    pet.photoUrl = photoUrl;
    return this.petsRepository.save(pet);
  }

  async remove(id: number, ownerId: number): Promise<void> {
    const pet = await this.findOne(id, ownerId);

    await this.petsRepository.remove(pet);
  }

  /**
   * Returns unified pet profile, booking history, and veterinary visit records.
   * Strictly verifies that the requester is either the owning pet owner
   * or a veterinarian assigned to a booking for this pet.
   */
  async getPetDetails(
    petId: number,
    requesterId: number,
    requesterRole: UserRole,
  ) {
    const pet = await this.petsRepository.findOne({ where: { id: petId } });
    if (!pet) {
      throw new NotFoundException('Pet not found');
    }

    if (requesterRole === UserRole.PET_OWNER) {
      if (pet.ownerId !== requesterId) {
        throw new ForbiddenException('You do not have access to this pet');
      }
    } else if (requesterRole === UserRole.VETERINARIAN) {
      const assigned = await this.bookingsRepository.findOne({
        where: { petId, providerId: requesterId },
      });
      if (!assigned) {
        throw new ForbiddenException(
          'You can only view details of pets assigned to your appointments',
        );
      }
    } else if (requesterRole !== UserRole.ADMIN) {
      // Service staff must never access full veterinary pet details endpoint.
      throw new ForbiddenException(
        'Access to full pet medical details is restricted',
      );
    }

    const bookings = await this.bookingsRepository.find({
      where: { petId },
      relations: { service: true, provider: true },
      order: { bookingDate: 'DESC', bookingTime: 'DESC' },
    });

    const medicalRecords = await this.medicalRecordsRepository.find({
      where: { petId },
      relations: { veterinarian: true },
      order: { examinationDate: 'DESC', createdAt: 'DESC' },
    });

    return {
      pet,
      bookings: bookings.map((b) => ({
        id: b.id,
        bookingRef: b.bookingRef,
        bookingDate: b.bookingDate,
        bookingTime: b.bookingTime,
        status: b.status,
        paymentStatus: b.paymentStatus,
        totalAmount: b.totalAmount,
        service: b.service
          ? {
              id: b.service.id,
              name: b.service.name,
              category: b.service.category,
            }
          : null,
        provider: b.provider
          ? { id: b.provider.id, fullName: b.provider.fullName }
          : null,
      })),
      medicalRecords: medicalRecords.map((r) => ({
        ...r,
        veterinarian: r.veterinarian
          ? { id: r.veterinarian.id, fullName: r.veterinarian.fullName }
          : null,
      })),
    };
  }
}
