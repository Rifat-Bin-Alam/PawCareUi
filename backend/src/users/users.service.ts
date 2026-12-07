import {
  ConflictException,
  Injectable,
  UnauthorizedException,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';

import {
  User,
  UserRole,
  UserAccountStatus,
  ProviderApplicationStatus,
} from './entities/user.entity';
import { StaffProfile } from './entities/staff-profile.entity';
import { ProviderApplication } from './entities/provider-application.entity';
import { Department } from '../departments/entities/department.entity';

import { RegisterUserDto } from './dto/register-user.dto';
import { LoginUserDto } from './dto/login-user.dto';
import { CreateProviderApplicationDto } from './dto/create-provider-application.dto';
import { CreateStaffDto } from './dto/create-staff.dto';
import { UpdateProfileDto } from '../auth/dto/update-profile.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,

    @InjectRepository(ProviderApplication)
    private readonly providerApplicationsRepository: Repository<ProviderApplication>,

    @InjectRepository(StaffProfile)
    private readonly staffProfilesRepository: Repository<StaffProfile>,

    @InjectRepository(Department)
    private readonly departmentsRepository: Repository<Department>,
  ) {}

  async findByEmail(email: string): Promise<User | null> {
    return this.usersRepository.findOne({
      where: { email: email.toLowerCase().trim() },
    });
  }

  async findById(id: number): Promise<User | null> {
    return this.usersRepository.findOne({
      where: { id },
    });
  }

  async register(dto: RegisterUserDto): Promise<User> {
    const email = dto.email.toLowerCase().trim();
    const existingUser = await this.findByEmail(email);

    if (existingUser) {
      throw new ConflictException('Email is already registered');
    }

    const saltRounds = Number(process.env.BCRYPT_SALT_ROUNDS) || 12;
    const hashedPassword = await bcrypt.hash(dto.password, saltRounds);

    // Public registration is strictly locked to PET_OWNER.
    const user = this.usersRepository.create({
      email,
      password: hashedPassword,
      fullName: dto.fullName.trim(),
      phone: dto.phone.trim(),
      role: UserRole.PET_OWNER,
      accountStatus: UserAccountStatus.ACTIVE,
      isActive: true,
      providerApplicationStatus: ProviderApplicationStatus.NOT_APPLIED,
    });

    return this.usersRepository.save(user);
  }

  async validateLogin(dto: LoginUserDto): Promise<User> {
    const user = await this.findByEmail(dto.email);

    if (!user || !(await bcrypt.compare(dto.password, user.password))) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (
      !user.isActive ||
      user.accountStatus !== UserAccountStatus.ACTIVE
    ) {
      throw new UnauthorizedException(
        'This account is suspended or deactivated',
      );
    }

    return user;
  }

  async updateOwnProfile(userId: number, dto: UpdateProfileDto): Promise<User> {
    const user = await this.findById(userId);
    if (!user) {
      throw new NotFoundException('User account not found');
    }

    if (dto.fullName !== undefined) user.fullName = dto.fullName.trim();
    if (dto.phone !== undefined) user.phone = dto.phone.trim();
    if (dto.address !== undefined) user.address = dto.address.trim() || null;
    if (dto.bio !== undefined) user.bio = dto.bio.trim() || null;

    if (
      dto.specialty !== undefined &&
      (user.role === UserRole.VETERINARIAN ||
        user.role === UserRole.SERVICE_STAFF ||
        user.role === UserRole.SERVICE_PROVIDER)
    ) {
      user.specialty = dto.specialty.trim() || null;
    }

    const saved = await this.usersRepository.save(user);

    // Sync matching StaffProfile record if one exists.
    const staffProfile = await this.staffProfilesRepository.findOne({
      where: { userId },
    });
    if (staffProfile) {
      if (dto.address !== undefined) staffProfile.clinicAddress = saved.address;
      if (dto.bio !== undefined) staffProfile.bio = saved.bio;
      if (dto.specialty !== undefined) staffProfile.specialty = saved.specialty;
      await this.staffProfilesRepository.save(staffProfile);
    }

    return saved;
  }

  async findPublicStaffDirectory() {
    const staffUsers = await this.usersRepository.find({
      where: {
        role: In([
          UserRole.VETERINARIAN,
          UserRole.SERVICE_STAFF,
          UserRole.SERVICE_PROVIDER,
        ]),
        isActive: true,
        accountStatus: UserAccountStatus.ACTIVE,
      },
      order: { id: 'ASC' },
    });

    const profiles = await this.staffProfilesRepository.find({
      relations: { department: true },
    });
    const profileMap = new Map(profiles.map((p) => [p.userId, p]));

    return staffUsers.map((u) => {
      const profile = profileMap.get(u.id);
      return {
        id: u.id,
        fullName: u.fullName,
        role: u.role,
        specialty: profile?.specialty ?? u.specialty,
        bio: profile?.bio ?? u.bio,
        address: profile?.clinicAddress ?? u.address,
        title: profile?.title ?? null,
        department: profile?.department
          ? {
              id: profile.department.id,
              name: profile.department.name,
              slug: profile.department.slug,
            }
          : null,
      };
    });
  }

  async findAllForAdmin() {
    const users = await this.usersRepository.find({
      order: { createdAt: 'DESC' },
    });
    const profiles = await this.staffProfilesRepository.find({
      relations: { department: true },
    });
    const profileMap = new Map(profiles.map((p) => [p.userId, p]));

    return users.map((u) => ({
      id: u.id,
      email: u.email,
      fullName: u.fullName,
      phone: u.phone,
      role: u.role,
      accountStatus: u.accountStatus,
      isActive: u.isActive,
      address: u.address,
      bio: u.bio,
      specialty: u.specialty,
      providerApplicationStatus: u.providerApplicationStatus,
      staffProfile: profileMap.get(u.id) ?? null,
      createdAt: u.createdAt,
      updatedAt: u.updatedAt,
    }));
  }

  async updateAccountStatus(
    targetUserId: number,
    adminId: number,
    accountStatus: UserAccountStatus,
  ) {
    if (targetUserId === adminId) {
      throw new ForbiddenException(
        'Administrators cannot change their own account status',
      );
    }

    const user = await this.findById(targetUserId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    user.accountStatus = accountStatus;
    user.isActive = accountStatus === UserAccountStatus.ACTIVE;

    const saved = await this.usersRepository.save(user);
    return {
      id: saved.id,
      email: saved.email,
      fullName: saved.fullName,
      role: saved.role,
      accountStatus: saved.accountStatus,
      isActive: saved.isActive,
    };
  }

  async createStaffAccount(dto: CreateStaffDto) {
    const email = dto.email.toLowerCase().trim();
    const existing = await this.findByEmail(email);
    if (existing) {
      throw new ConflictException('Email is already registered');
    }

    if (
      dto.role !== UserRole.VETERINARIAN &&
      dto.role !== UserRole.SERVICE_STAFF
    ) {
      throw new BadRequestException(
        'Staff accounts must be VETERINARIAN or SERVICE_STAFF',
      );
    }

    let departmentId: number | null = dto.departmentId ?? null;
    if (departmentId) {
      const dept = await this.departmentsRepository.findOne({
        where: { id: departmentId },
      });
      if (!dept) {
        throw new NotFoundException('Department not found');
      }
    } else {
      const slug =
        dto.role === UserRole.VETERINARIAN
          ? 'VETERINARY'
          : 'GROOMING_AND_BOARDING';
      const defaultDept = await this.departmentsRepository.findOne({
        where: { slug },
      });
      departmentId = defaultDept?.id ?? null;
    }

    const saltRounds = Number(process.env.BCRYPT_SALT_ROUNDS) || 12;
    const hashedPassword = await bcrypt.hash(dto.password, saltRounds);

    return this.usersRepository.manager.transaction(async (manager) => {
      const users = manager.getRepository(User);
      const profiles = manager.getRepository(StaffProfile);

      const user = await users.save(
        users.create({
          email,
          password: hashedPassword,
          fullName: dto.fullName.trim(),
          phone: dto.phone.trim(),
          role: dto.role,
          accountStatus: UserAccountStatus.ACTIVE,
          isActive: true,
          providerApplicationStatus: ProviderApplicationStatus.APPROVED,
          address: dto.address?.trim() || null,
          bio: dto.bio?.trim() || null,
          specialty: dto.specialty?.trim() || null,
        }),
      );

      const profile = await profiles.save(
        profiles.create({
          userId: user.id,
          departmentId,
          title: dto.title?.trim() || null,
          specialty: dto.specialty?.trim() || null,
          licenseNumber: dto.licenseNumber?.trim() || null,
          experienceYears: dto.experienceYears ?? null,
          clinicAddress: dto.address?.trim() || null,
          bio: dto.bio?.trim() || null,
          isAvailable: true,
        }),
      );

      return {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role,
        accountStatus: user.accountStatus,
        isActive: user.isActive,
        staffProfile: profile,
      };
    });
  }

  async submitProviderApplication(
    userId: number,
    dto: CreateProviderApplicationDto,
  ): Promise<ProviderApplication> {
    return this.usersRepository.manager.transaction(async (manager) => {
      const users = manager.getRepository(User);
      const applications = manager.getRepository(ProviderApplication);

      const user = await users.findOne({
        where: { id: userId },
      });

      if (!user || !user.isActive) {
        throw new NotFoundException('User account not found');
      }

      if (user.role !== UserRole.PET_OWNER) {
        throw new ForbiddenException(
          'Only pet owners can apply to become service providers',
        );
      }

      if (
        user.providerApplicationStatus === ProviderApplicationStatus.PENDING ||
        user.providerApplicationStatus === ProviderApplicationStatus.APPROVED
      ) {
        throw new ConflictException(
          'You already have an active provider application',
        );
      }

      const application = applications.create({
        userId,
        businessName: dto.businessName.trim(),
        serviceCategory: dto.serviceCategory,
        businessAddress: dto.businessAddress.trim(),
        businessDescription: dto.businessDescription.trim(),
        status: ProviderApplicationStatus.PENDING,
      });

      user.providerApplicationStatus = ProviderApplicationStatus.PENDING;

      await users.save(user);
      return applications.save(application);
    });
  }

  async applyForProvider(userId: number): Promise<User> {
    const user = await this.findById(userId);

    if (!user || !user.isActive) {
      throw new NotFoundException('User account not found');
    }

    if (user.role !== UserRole.PET_OWNER) {
      throw new ForbiddenException(
        'Only pet owners can apply to become service providers',
      );
    }

    if (
      user.providerApplicationStatus === ProviderApplicationStatus.PENDING
    ) {
      throw new ConflictException(
        'Your provider application is already pending',
      );
    }

    if (
      user.providerApplicationStatus === ProviderApplicationStatus.APPROVED
    ) {
      throw new ConflictException(
        'Your provider application has already been approved',
      );
    }

    user.providerApplicationStatus = ProviderApplicationStatus.PENDING;

    return this.usersRepository.save(user);
  }

  async findPendingProviderApplications(): Promise<ProviderApplication[]> {
    return this.providerApplicationsRepository.find({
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
  }

  async approveProviderApplication(
    applicationId: number,
    adminId: number,
  ): Promise<User> {
    return this.usersRepository.manager.transaction(async (manager) => {
      const users = manager.getRepository(User);
      const applications = manager.getRepository(ProviderApplication);

      const application = await applications.findOne({
        where: { id: applicationId },
      });

      if (!application) {
        throw new NotFoundException('Provider application not found');
      }

      if (application.userId === adminId) {
        throw new ForbiddenException(
          'Administrators cannot approve their own applications',
        );
      }

      if (application.status !== ProviderApplicationStatus.PENDING) {
        throw new ConflictException(
          'This provider application is no longer pending',
        );
      }

      const user = await users.findOne({
        where: { id: application.userId },
      });

      if (!user || !user.isActive) {
        throw new NotFoundException('Applicant account not found or inactive');
      }

      if (
        user.role !== UserRole.PET_OWNER ||
        user.providerApplicationStatus !== ProviderApplicationStatus.PENDING
      ) {
        throw new ConflictException(
          'Applicant does not have a valid pending provider application',
        );
      }

      application.status = ProviderApplicationStatus.APPROVED;
      application.reviewedBy = adminId;
      application.reviewedAt = new Date();

      user.providerApplicationStatus = ProviderApplicationStatus.APPROVED;
      user.role = UserRole.SERVICE_PROVIDER;

      await applications.save(application);
      return users.save(user);
    });
  }

  async rejectProviderApplication(
    applicationId: number,
    adminId: number,
  ): Promise<User> {
    return this.usersRepository.manager.transaction(async (manager) => {
      const users = manager.getRepository(User);
      const applications = manager.getRepository(ProviderApplication);

      const application = await applications.findOne({
        where: { id: applicationId },
      });

      if (!application) {
        throw new NotFoundException('Provider application not found');
      }

      if (application.userId === adminId) {
        throw new ForbiddenException(
          'Administrators cannot reject their own applications',
        );
      }

      if (application.status !== ProviderApplicationStatus.PENDING) {
        throw new ConflictException(
          'This provider application is no longer pending',
        );
      }

      const user = await users.findOne({
        where: { id: application.userId },
      });

      if (!user || !user.isActive) {
        throw new NotFoundException('Applicant account not found or inactive');
      }

      if (
        user.role !== UserRole.PET_OWNER ||
        user.providerApplicationStatus !== ProviderApplicationStatus.PENDING
      ) {
        throw new ConflictException(
          'Applicant does not have a valid pending provider application',
        );
      }

      application.status = ProviderApplicationStatus.REJECTED;
      application.reviewedBy = adminId;
      application.reviewedAt = new Date();

      user.providerApplicationStatus = ProviderApplicationStatus.REJECTED;

      await applications.save(application);
      return users.save(user);
    });
  }
}
