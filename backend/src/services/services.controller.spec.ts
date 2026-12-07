
import { Test, TestingModule } from '@nestjs/testing';
import {
  UnauthorizedException,
  NotFoundException,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';

import { ServicesController } from './services.controller';
import { ServicesService } from './services.service';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ServiceCategory } from './entities/service.entity';

describe('ServicesController', () => {
  let controller: ServicesController;
  let servicesService: jest.Mocked<ServicesService>;

  const mockService = {
    id: 1,
    name: 'Pet Grooming',
    category: ServiceCategory.GROOMING,
    description: 'Professional pet grooming',
    price: 500,
    durationMinutes: 60,
    isActive: true,
    providerId: 10,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockRequest = {
    session: {
      userId: 10,
    },
  } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ServicesController],
      providers: [
        {
          provide: ServicesService,
          useValue: {
            findAll: jest.fn(),
            findOne: jest.fn(),
            findAllByProvider: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
            remove: jest.fn(),
          },
        },
      ],
    })
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .compile();

    controller = module.get<ServicesController>(ServicesController);
    servicesService = module.get(ServicesService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should return public active services', async () => {
    servicesService.findAll.mockResolvedValue([mockService] as any);

    const result = await controller.findAll();

    expect(servicesService.findAll).toHaveBeenCalled();
    expect(result).toEqual([mockService]);
  });

  it('should return one service by ID', async () => {
    servicesService.findOne.mockResolvedValue(mockService as any);

    const result = await controller.findOne(1);

    expect(servicesService.findOne).toHaveBeenCalledWith(1);
    expect(result).toEqual(mockService);
  });

  it('should return services for the logged-in provider', async () => {
    servicesService.findAllByProvider.mockResolvedValue([mockService] as any);

    const result = await controller.findMine(mockRequest);

    expect(servicesService.findAllByProvider).toHaveBeenCalledWith(10);
    expect(result).toEqual([mockService]);
  });

  it('should throw UnauthorizedException if provider session is missing', async () => {
    const requestWithoutUser = {
      session: {},
    } as any;

    expect(() => controller.findMine(requestWithoutUser)).toThrow(
      UnauthorizedException,
    );

    expect(servicesService.findAllByProvider).not.toHaveBeenCalled();
  });

  it('should create a service for the logged-in provider', async () => {
    const dto = {
      name: 'Pet Grooming',
      category: ServiceCategory.GROOMING,
      description: 'Professional pet grooming',
      price: 500,
      durationMinutes: 60,
    };

    servicesService.create.mockResolvedValue(mockService as any);

    const result = await controller.create(dto, mockRequest);

    expect(servicesService.create).toHaveBeenCalledWith(10, dto);
    expect(result).toEqual(mockService);
  });

  it('should update a service using the logged-in provider ID', async () => {
    const dto = { price: 700 };
    const updatedService = { ...mockService, price: 700 };

    servicesService.update.mockResolvedValue(updatedService as any);

    const result = await controller.update(1, dto, mockRequest);

    expect(servicesService.update).toHaveBeenCalledWith(1, 10, dto);
    expect(result).toEqual(updatedService);
  });

  it('should deactivate a service using the logged-in provider ID', async () => {
    servicesService.remove.mockResolvedValue(undefined);

    const result = await controller.remove(1, mockRequest);

    expect(servicesService.remove).toHaveBeenCalledWith(1, 10);
    expect(result).toEqual({
      message: 'Service deactivated successfully',
    });
  });

  it('should propagate NotFoundException when service does not exist', async () => {
    servicesService.findOne.mockRejectedValue(
      new NotFoundException('Service not found'),
    );

    await expect(controller.findOne(999)).rejects.toThrow(
      NotFoundException,
    );
  });
});
