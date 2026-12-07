
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';

import { ServicesService } from './services.service';
import { Service, ServiceCategory } from './entities/service.entity';

describe('ServicesService', () => {
  let service: ServicesService;
  let repository: jest.Mocked<Repository<Service>>;

  const mockService: Service = {
    id: 1,
    name: 'Pet Grooming',
    category: ServiceCategory.GROOMING,
    description: 'Professional pet grooming',
    price: 500,
    durationMinutes: 60,
    isActive: true,
    providerId: 10,
    provider: undefined,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ServicesService,
        {
          provide: getRepositoryToken(Service),
          useValue: {
            create: jest.fn(),
            save: jest.fn(),
            find: jest.fn(),
            findOne: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<ServicesService>(ServicesService);
    repository = module.get(getRepositoryToken(Service));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should create a service with the logged-in provider ID', async () => {
    const dto = {
      name: 'Pet Grooming',
      category: ServiceCategory.GROOMING,
      description: 'Professional pet grooming',
      price: 500,
      durationMinutes: 60,
    };

    repository.create.mockReturnValue(mockService);
    repository.save.mockResolvedValue(mockService);

    const result = await service.create(10, dto);

    expect(repository.create).toHaveBeenCalledWith({
      ...dto,
      providerId: 10,
    });
    expect(result).toEqual(mockService);
  });

  it('should return only active public services', async () => {
    repository.find.mockResolvedValue([mockService]);

    const result = await service.findAll();

    expect(repository.find).toHaveBeenCalledWith({
      where: { isActive: true },
      order: { createdAt: 'DESC' },
    });
    expect(result).toEqual([mockService]);
  });

  it('should return services belonging to a specific provider', async () => {
    repository.find.mockResolvedValue([mockService]);

    const result = await service.findAllByProvider(10);

    expect(repository.find).toHaveBeenCalledWith({
      where: { providerId: 10 },
      order: { createdAt: 'DESC' },
    });
    expect(result).toEqual([mockService]);
  });

  it('should find an active service by ID', async () => {
    repository.findOne.mockResolvedValue(mockService);

    const result = await service.findOne(1);

    expect(repository.findOne).toHaveBeenCalledWith({
      where: { id: 1, isActive: true },
    });
    expect(result).toEqual(mockService);
  });

  it('should throw NotFoundException when an active service is not found', async () => {
    repository.findOne.mockResolvedValue(null);

    await expect(service.findOne(999)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('should update a service owned by the provider', async () => {
    const updatedService = {
      ...mockService,
      price: 700,
    };

    repository.findOne.mockResolvedValue({ ...mockService });
    repository.save.mockResolvedValue(updatedService);

    const result = await service.update(1, 10, {
      price: 700,
    });

    expect(repository.findOne).toHaveBeenCalledWith({
      where: { id: 1, providerId: 10 },
    });
    expect(result.price).toBe(700);
  });

  it('should prevent a provider from updating another provider service', async () => {
    repository.findOne.mockResolvedValue(null);

    await expect(
      service.update(1, 20, { price: 700 }),
    ).rejects.toThrow(NotFoundException);

    expect(repository.save).not.toHaveBeenCalled();
  });

  it('should deactivate a service owned by the provider', async () => {
    const serviceToDeactivate = { ...mockService };

    repository.findOne.mockResolvedValue(serviceToDeactivate);
    repository.save.mockImplementation(
      async (savedService) => savedService as Service,
    );

    await service.remove(1, 10);

    expect(serviceToDeactivate.isActive).toBe(false);
    expect(repository.save).toHaveBeenCalledWith(serviceToDeactivate);
  });

  it('should prevent a provider from deleting another provider service', async () => {
    repository.findOne.mockResolvedValue(null);

    await expect(service.remove(1, 20)).rejects.toThrow(
      NotFoundException,
    );

    expect(repository.save).not.toHaveBeenCalled();
  });

  it('should allow a provider to reactivate a deactivated service', async () => {
    const inactiveService = {
      ...mockService,
      isActive: false,
    };

    const reactivatedService = {
      ...inactiveService,
      isActive: true,
    };

    repository.findOne.mockResolvedValue(inactiveService);
    repository.save.mockResolvedValue(reactivatedService);

    const result = await service.update(1, 10, {
      isActive: true,
    });

    expect(repository.findOne).toHaveBeenCalledWith({
      where: { id: 1, providerId: 10 },
    });
    expect(result.isActive).toBe(true);
  });
});
