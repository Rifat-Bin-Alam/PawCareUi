
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

import { UsersService } from './users.service';

import {
  User,
  UserRole,
  ProviderApplicationStatus,
} from './entities/user.entity';

import { ProviderApplication } from './entities/provider-application.entity';
import { StaffProfile } from './entities/staff-profile.entity';
import { Department } from '../departments/entities/department.entity';
import { ServiceCategory } from '../services/entities/service.entity';

describe('UsersService', () => {
  let service: UsersService;

  let userRepository: any;
  let applicationRepository: any;
  let manager: any;

  const mockUser: User = {
    id: 1,
    email: 'provider@example.com',
    password: 'hashed-password',
    fullName: 'Test Provider',
    phone: '01712345678',
    role: UserRole.PET_OWNER,
    providerApplicationStatus: ProviderApplicationStatus.NOT_APPLIED,
    accountStatus: 'ACTIVE' as any,
    isActive: true,
    address: null,
    bio: null,
    specialty: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockApplication: ProviderApplication = {
    id: 10,
    userId: 1,
    user: mockUser,
    businessName: 'Happy Paws',
    serviceCategory: ServiceCategory.GROOMING,
    businessAddress: 'Dhaka, Bangladesh',
    businessDescription: 'Professional pet grooming services for pets.',
    status: ProviderApplicationStatus.PENDING,
    reviewedBy: null,
    reviewedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    userRepository = {
      findOne: jest.fn(),
      find: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
    };

    applicationRepository = {
      findOne: jest.fn(),
      find: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
    };

    manager = {
      getRepository: jest.fn((entity) => {
        if (entity === User) return userRepository;
        if (entity === ProviderApplication) return applicationRepository;

        throw new Error('Unexpected entity');
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: getRepositoryToken(User),
          useValue: {
            ...userRepository,
            manager: {
              transaction: jest.fn((callback) => callback(manager)),
            },
          },
        },
        {
          provide: getRepositoryToken(ProviderApplication),
          useValue: applicationRepository,
        },
        {
          provide: getRepositoryToken(StaffProfile),
          useValue: { findOne: jest.fn(), find: jest.fn(), save: jest.fn(), create: jest.fn() },
        },
        {
          provide: getRepositoryToken(Department),
          useValue: { findOne: jest.fn(), find: jest.fn() },
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should submit a provider application with business details', async () => {
    const user = { ...mockUser };
    const application = { ...mockApplication };

    userRepository.findOne.mockResolvedValue(user);
    applicationRepository.create.mockReturnValue(application);
    applicationRepository.save.mockResolvedValue(application);
    userRepository.save.mockResolvedValue(user);

    const result = await service.submitProviderApplication(1, {
      businessName: 'Happy Paws',
      serviceCategory: ServiceCategory.GROOMING,
      businessAddress: 'Dhaka, Bangladesh',
      businessDescription: 'Professional pet grooming services for pets.',
    });

    expect(applicationRepository.create).toHaveBeenCalledWith({
      userId: 1,
      businessName: 'Happy Paws',
      serviceCategory: ServiceCategory.GROOMING,
      businessAddress: 'Dhaka, Bangladesh',
      businessDescription: 'Professional pet grooming services for pets.',
      status: ProviderApplicationStatus.PENDING,
    });

    expect(applicationRepository.save).toHaveBeenCalledWith(application);

    expect(user.providerApplicationStatus).toBe(
      ProviderApplicationStatus.PENDING,
    );

    expect(userRepository.save).toHaveBeenCalledWith(user);
    expect(result).toEqual(application);
  });

  it('should reject duplicate pending applications', async () => {
    userRepository.findOne.mockResolvedValue({
      ...mockUser,
      providerApplicationStatus: ProviderApplicationStatus.PENDING,
    });

    await expect(
      service.submitProviderApplication(1, {
        businessName: 'Happy Paws',
        serviceCategory: ServiceCategory.GROOMING,
        businessAddress: 'Dhaka, Bangladesh',
        businessDescription: 'Professional pet grooming services for pets.',
      }),
    ).rejects.toThrow(ConflictException);

    expect(applicationRepository.save).not.toHaveBeenCalled();
  });

  it('should reject inactive applicants', async () => {
    userRepository.findOne.mockResolvedValue({
      ...mockUser,
      isActive: false,
    });

    await expect(
      service.submitProviderApplication(1, {
        businessName: 'Happy Paws',
        serviceCategory: ServiceCategory.GROOMING,
        businessAddress: 'Dhaka, Bangladesh',
        businessDescription: 'Professional pet grooming services for pets.',
      }),
    ).rejects.toThrow(NotFoundException);

    expect(applicationRepository.save).not.toHaveBeenCalled();
  });

  it('should list pending applications', async () => {
    applicationRepository.find.mockResolvedValue([mockApplication]);

    const result = await service.findPendingProviderApplications();

    expect(applicationRepository.find).toHaveBeenCalledWith({
      where: {
        status: ProviderApplicationStatus.PENDING,
      },
      relations: {
        user: true,
      },
      order: {
        createdAt: 'ASC',
      },
    });

    expect(result).toEqual([mockApplication]);
  });

  it('should approve an application by application ID', async () => {
    const user = {
      ...mockUser,
      providerApplicationStatus: ProviderApplicationStatus.PENDING,
    };

    const application = { ...mockApplication };

    applicationRepository.findOne.mockResolvedValue(application);
    userRepository.findOne.mockResolvedValue(user);
    applicationRepository.save.mockResolvedValue(application);
    userRepository.save.mockResolvedValue(user);

    const result = await service.approveProviderApplication(10, 99);

    expect(application.status).toBe(
      ProviderApplicationStatus.APPROVED,
    );

    expect(application.reviewedBy).toBe(99);
    expect(application.reviewedAt).toBeInstanceOf(Date);

    expect(user.role).toBe(UserRole.SERVICE_PROVIDER);
    expect(user.providerApplicationStatus).toBe(
      ProviderApplicationStatus.APPROVED,
    );

    expect(applicationRepository.save).toHaveBeenCalledWith(application);
    expect(userRepository.save).toHaveBeenCalledWith(user);
    expect(result).toEqual(user);
  });

  it('should reject an application by application ID', async () => {
    const user = {
      ...mockUser,
      providerApplicationStatus: ProviderApplicationStatus.PENDING,
    };

    const application = { ...mockApplication };

    applicationRepository.findOne.mockResolvedValue(application);
    userRepository.findOne.mockResolvedValue(user);
    applicationRepository.save.mockResolvedValue(application);
    userRepository.save.mockResolvedValue(user);

    const result = await service.rejectProviderApplication(10, 99);

    expect(application.status).toBe(
      ProviderApplicationStatus.REJECTED,
    );

    expect(application.reviewedBy).toBe(99);
    expect(application.reviewedAt).toBeInstanceOf(Date);

    expect(user.providerApplicationStatus).toBe(
      ProviderApplicationStatus.REJECTED,
    );

    expect(user.role).toBe(UserRole.PET_OWNER);

    expect(applicationRepository.save).toHaveBeenCalledWith(application);
    expect(userRepository.save).toHaveBeenCalledWith(user);
    expect(result).toEqual(user);
  });

  it('should prevent an admin from approving their own application', async () => {
    applicationRepository.findOne.mockResolvedValue({
      ...mockApplication,
      userId: 1,
    });

    await expect(
      service.approveProviderApplication(10, 1),
    ).rejects.toThrow(ForbiddenException);

    expect(userRepository.save).not.toHaveBeenCalled();
  });

  it('should prevent an admin from rejecting their own application', async () => {
    applicationRepository.findOne.mockResolvedValue({
      ...mockApplication,
      userId: 1,
    });

    await expect(
      service.rejectProviderApplication(10, 1),
    ).rejects.toThrow(ForbiddenException);

    expect(userRepository.save).not.toHaveBeenCalled();
  });

  it('should reject approval when the application is not pending', async () => {
    applicationRepository.findOne.mockResolvedValue({
      ...mockApplication,
      status: ProviderApplicationStatus.REJECTED,
    });

    await expect(
      service.approveProviderApplication(10, 99),
    ).rejects.toThrow(ConflictException);

    expect(userRepository.save).not.toHaveBeenCalled();
  });

  it('should reject rejection when the application is not pending', async () => {
    applicationRepository.findOne.mockResolvedValue({
      ...mockApplication,
      status: ProviderApplicationStatus.APPROVED,
    });

    await expect(
      service.rejectProviderApplication(10, 99),
    ).rejects.toThrow(ConflictException);

    expect(userRepository.save).not.toHaveBeenCalled();
  });
});
