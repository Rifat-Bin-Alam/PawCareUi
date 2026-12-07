import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

export enum DepartmentSlug {
  VETERINARY = 'VETERINARY',
  GROOMING_AND_BOARDING = 'GROOMING_AND_BOARDING',
}

@Entity('departments')
@Index(['slug'], { unique: true })
export class Department {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 120, unique: true })
  name: string;

  @Column({ type: 'text', unique: true })
  slug: DepartmentSlug | string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
