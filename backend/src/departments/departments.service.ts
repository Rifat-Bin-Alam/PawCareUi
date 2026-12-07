import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Department } from './entities/department.entity';
import { ServiceCategoryEntity } from './entities/service-category.entity';

@Injectable()
export class DepartmentsService {
  constructor(
    @InjectRepository(Department)
    private readonly departmentsRepository: Repository<Department>,
    @InjectRepository(ServiceCategoryEntity)
    private readonly categoriesRepository: Repository<ServiceCategoryEntity>,
  ) {}

  findAllDepartments(): Promise<Department[]> {
    return this.departmentsRepository.find({
      where: { isActive: true },
      order: { id: 'ASC' },
    });
  }

  findAllDepartmentsForAdmin(): Promise<Department[]> {
    return this.departmentsRepository.find({ order: { id: 'ASC' } });
  }

  async createDepartment(dto: {
    name: string;
    slug: string;
    description?: string;
  }): Promise<Department> {
    const slug = dto.slug.trim().toUpperCase();
    const existing = await this.departmentsRepository.findOne({
      where: { slug },
    });
    if (existing) {
      throw new ConflictException('Department slug already exists');
    }
    const dept = this.departmentsRepository.create({
      name: dto.name.trim(),
      slug,
      description: dto.description?.trim() || null,
      isActive: true,
    });
    return this.departmentsRepository.save(dept);
  }

  async updateDepartment(
    id: number,
    dto: { name?: string; description?: string; isActive?: boolean },
  ): Promise<Department> {
    const dept = await this.departmentsRepository.findOne({ where: { id } });
    if (!dept) throw new NotFoundException('Department not found');
    if (dto.name !== undefined) dept.name = dto.name.trim();
    if (dto.description !== undefined)
      dept.description = dto.description.trim() || null;
    if (dto.isActive !== undefined) dept.isActive = dto.isActive;
    return this.departmentsRepository.save(dept);
  }

  findAllCategories(): Promise<ServiceCategoryEntity[]> {
    return this.categoriesRepository.find({
      where: { isActive: true },
      relations: { department: true },
      order: { id: 'ASC' },
    });
  }

  async createCategory(dto: {
    name: string;
    code: string;
    departmentId: number;
    description?: string;
  }): Promise<ServiceCategoryEntity> {
    const dept = await this.departmentsRepository.findOne({
      where: { id: dto.departmentId },
    });
    if (!dept) throw new NotFoundException('Department not found');

    const code = dto.code.trim().toUpperCase();
    const existing = await this.categoriesRepository.findOne({
      where: { code },
    });
    if (existing) {
      throw new ConflictException('Category code already exists');
    }

    const cat = this.categoriesRepository.create({
      name: dto.name.trim(),
      code,
      departmentId: dto.departmentId,
      description: dto.description?.trim() || null,
      isActive: true,
    });
    return this.categoriesRepository.save(cat);
  }

  async updateCategory(
    id: number,
    dto: {
      name?: string;
      description?: string;
      departmentId?: number;
      isActive?: boolean;
    },
  ): Promise<ServiceCategoryEntity> {
    const cat = await this.categoriesRepository.findOne({ where: { id } });
    if (!cat) throw new NotFoundException('Service category not found');

    if (dto.departmentId !== undefined) {
      const dept = await this.departmentsRepository.findOne({
        where: { id: dto.departmentId },
      });
      if (!dept) throw new NotFoundException('Department not found');
      cat.departmentId = dto.departmentId;
    }
    if (dto.name !== undefined) cat.name = dto.name.trim();
    if (dto.description !== undefined)
      cat.description = dto.description.trim() || null;
    if (dto.isActive !== undefined) cat.isActive = dto.isActive;

    return this.categoriesRepository.save(cat);
  }
}
