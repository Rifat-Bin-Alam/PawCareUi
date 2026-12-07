import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToOne,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { User } from './user.entity';
import { Department } from '../../departments/entities/department.entity';

@Entity('staff_profiles')
@Index(['userId'], { unique: true })
@Index(['departmentId'])
export class StaffProfile {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column({ type: 'integer', nullable: true })
  departmentId: number | null;

  @ManyToOne(() => Department, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'departmentId' })
  department: Department | null;

  @Column({ type: 'text', nullable: true })
  title: string | null;

  @Column({ type: 'text', nullable: true })
  specialty: string | null;

  @Column({ type: 'text', nullable: true })
  licenseNumber: string | null;

  @Column({ type: 'integer', nullable: true })
  experienceYears: number | null;

  @Column({ type: 'text', nullable: true })
  clinicAddress: string | null;

  @Column({ type: 'text', nullable: true })
  bio: string | null;

  @Column({ default: true })
  isAvailable: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
