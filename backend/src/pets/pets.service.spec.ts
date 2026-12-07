
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';

import { PetsService } from './pets.service';
import { Pet } from './entities/pet.entity';
import { Booking } from '../bookings/entities/booking.entity';
import { MedicalRecord } from '../medical-records/entities/medical-record.entity';

describe('PetsService', () => {
  let service: PetsService;
  let repository: jest.Mocked<Repository<Pet>>;

  const mockPet = {
    id: 1,
    name: 'Milo',
    species: 'dog',
    breed: 'Golden Retriever',
    dateOfBirth: null,
    gender: 'MALE',
    weight: 13,
    medicalNotes: null,
    ownerId: 4,
  } as Pet;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PetsService,
        {
          provide: getRepositoryToken(Pet),
          useValue: {
            create: jest.fn(),
            save: jest.fn(),
            find: jest.fn(),
            findOne: jest.fn(),
            remove: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(Booking),
          useValue: {
            find: jest.fn(),
            findOne: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(MedicalRecord),
          useValue: {
            find: jest.fn(),
            findOne: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<PetsService>(PetsService);
    repository = module.get(getRepositoryToken(Pet));
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findOne', () => {
    it('should return a pet belonging to the requesting owner', async () => {
      repository.findOne.mockResolvedValue(mockPet);

      const result = await service.findOne(1, 4);

      expect(result).toEqual(mockPet);
      expect(repository.findOne).toHaveBeenCalledWith({
        where: { id: 1, ownerId: 4 },
      });
    });

    it('should not return a pet belonging to another owner', async () => {
      repository.findOne.mockResolvedValue(null);

      await expect(service.findOne(1, 99)).rejects.toThrow(
        NotFoundException,
      );

      expect(repository.findOne).toHaveBeenCalledWith({
        where: { id: 1, ownerId: 99 },
      });
    });
  });

  describe('update', () => {
    it('should reject updates to another owner pet', async () => {
      repository.findOne.mockResolvedValue(null);

      await expect(
        service.update(1, 99, { name: 'Changed Name' }),
      ).rejects.toThrow(NotFoundException);

      expect(repository.save).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('should reject deletion of another owner pet', async () => {
      repository.findOne.mockResolvedValue(null);

      await expect(service.remove(1, 99)).rejects.toThrow(
        NotFoundException,
      );

      expect(repository.remove).not.toHaveBeenCalled();
    });
  });
});
