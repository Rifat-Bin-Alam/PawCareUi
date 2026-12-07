import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Department } from '../../departments/entities/department.entity';
import { ServiceCategoryEntity } from '../../departments/entities/service-category.entity';

export enum ServiceCategory {
  VETERINARY = 'VETERINARY',
  GROOMING = 'GROOMING',
  BOARDING = 'BOARDING',
  WELLNESS = 'WELLNESS',
}

@Entity('services')
@Index(['providerId'])
@Index(['category'])
@Index(['departmentId'])
export class Service {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 100 })
  name: string;

  @Column({
    type: 'simple-enum',
    enum: ServiceCategory,
  })
  category: ServiceCategory;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'real' })
  price: number;

  @Column({ type: 'real', default: 0 })
  advanceAmount: number;

  @Column()
  durationMinutes: number;

  @Column({ default: true })
  isActive: boolean;

  @Column()
  providerId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'providerId' })
  provider: User;

  @Column({ type: 'integer', nullable: true })
  departmentId: number | null;

  @ManyToOne(() => Department, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'departmentId' })
  department: Department | null;

  @Column({ type: 'integer', nullable: true })
  serviceCategoryId: number | null;

  @ManyToOne(() => ServiceCategoryEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'serviceCategoryId' })
  serviceCategoryRef: ServiceCategoryEntity | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
