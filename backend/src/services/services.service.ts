import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Service, ServiceCategory } from './entities/service.entity';
import { CreateServiceDto } from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';
import { UserRole } from '../users/entities/user.entity';

@Injectable()
export class ServicesService {
  constructor(
    @InjectRepository(Service)
    private readonly servicesRepository: Repository<Service>,
  ) {}

  // Create a service owned by the logged-in provider/staff
  async create(
    providerId: number,
    dto: CreateServiceDto,
    requesterRole?: UserRole,
  ): Promise<Service> {
    if (
      (requesterRole === UserRole.SERVICE_STAFF ||
        requesterRole === UserRole.SERVICE_PROVIDER) &&
      dto.category === ServiceCategory.VETERINARY
    ) {
      throw new ForbiddenException(
        'Service staff can only manage grooming, boarding, and wellness services',
      );
    }

    const service = this.servicesRepository.create({
      name: dto.name,
      category: dto.category,
      description: dto.description,
      price: dto.price,
      ...(dto.advanceAmount !== undefined
        ? { advanceAmount: dto.advanceAmount }
        : {}),
      durationMinutes: dto.durationMinutes,
      ...(dto.departmentId !== undefined
        ? { departmentId: dto.departmentId }
        : {}),
      providerId,
    });

    return this.servicesRepository.save(service);
  }

  // Public: return only active services
  async findAll(): Promise<Service[]> {
    return this.servicesRepository.find({
      where: { isActive: true },
      order: { createdAt: 'DESC' },
    });
  }

  // Public enriched catalog with sanitized provider and department details
  async findCatalog(category?: string, departmentId?: number) {
    const services = await this.servicesRepository.find({
      where: {
        isActive: true,
        ...(category ? { category: category as ServiceCategory } : {}),
        ...(departmentId ? { departmentId } : {}),
      },
      relations: {
        provider: true,
        department: true,
      },
      order: { createdAt: 'DESC' },
    });

    return services.map((s) => ({
      id: s.id,
      name: s.name,
      category: s.category,
      description: s.description,
      price: s.price,
      advanceAmount: s.advanceAmount,
      durationMinutes: s.durationMinutes,
      isActive: s.isActive,
      providerId: s.providerId,
      departmentId: s.departmentId,
      provider: s.provider
        ? {
            id: s.provider.id,
            fullName: s.provider.fullName,
            role: s.provider.role,
            specialty: s.provider.specialty,
          }
        : null,
      department: s.department
        ? {
            id: s.department.id,
            name: s.department.name,
            slug: s.department.slug,
          }
        : null,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    }));
  }

  // Admin: list all services (including inactive)
  async findAllForAdmin() {
    const services = await this.servicesRepository.find({
      relations: { provider: true, department: true },
      order: { createdAt: 'DESC' },
    });
    return services.map((s) => ({
      id: s.id,
      name: s.name,
      category: s.category,
      description: s.description,
      price: s.price,
      advanceAmount: s.advanceAmount,
      durationMinutes: s.durationMinutes,
      isActive: s.isActive,
      providerId: s.providerId,
      departmentId: s.departmentId,
      provider: s.provider
        ? {
            id: s.provider.id,
            fullName: s.provider.fullName,
            role: s.provider.role,
          }
        : null,
      department: s.department
        ? {
            id: s.department.id,
            name: s.department.name,
            slug: s.department.slug,
          }
        : null,
      createdAt: s.createdAt,
    }));
  }

  // Provider: return all services belonging to that provider
  async findAllByProvider(providerId: number): Promise<Service[]> {
    return this.servicesRepository.find({
      where: { providerId },
      order: { createdAt: 'DESC' },
    });
  }

  // Public: find one active service
  async findOne(id: number): Promise<Service> {
    const service = await this.servicesRepository.findOne({
      where: {
        id,
        isActive: true,
      },
    });

    if (!service) {
      throw new NotFoundException('Service not found');
    }

    return service;
  }

  // Provider or Admin: update or reactivate a service
  async update(
    id: number,
    providerId: number,
    dto: UpdateServiceDto,
    isAdmin = false,
  ): Promise<Service> {
    const service = await this.servicesRepository.findOne({
      where: isAdmin ? { id } : { id, providerId },
    });

    if (!service) {
      throw new NotFoundException('Service not found');
    }

    Object.assign(service, dto);

    return this.servicesRepository.save(service);
  }

  // Provider or Admin: deactivate a service
  async remove(
    id: number,
    providerId: number,
    isAdmin = false,
  ): Promise<void> {
    const service = await this.servicesRepository.findOne({
      where: isAdmin ? { id, isActive: true } : { id, providerId, isActive: true },
    });

    if (!service) {
      throw new NotFoundException('Service not found');
    }

    service.isActive = false;

    await this.servicesRepository.save(service);
  }
}
