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

export enum PetGender {
  MALE = 'MALE',
  FEMALE = 'FEMALE',
  UNKNOWN = 'UNKNOWN',
}

export enum WeightUnit {
  GRAMS = 'g',
  KILOGRAMS = 'kg',
}

export enum PetHealthStatus {
  HEALTHY = 'Healthy',
  UNDER_TREATMENT = 'Under Treatment',
  NEEDS_ATTENTION = 'Needs Attention',
  CRITICAL = 'Critical',
}

@Entity('pets')
@Index(['ownerId'])
export class Pet {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column()
  species: string;

  @Column({ type: 'text', nullable: true })
  breed: string | null;

  @Column({ type: 'real', nullable: true })
  age: number | null;

  @Column({ type: 'date', nullable: true })
  dateOfBirth: string | null;

  @Column({
    type: 'simple-enum',
    enum: PetGender,
    default: PetGender.UNKNOWN,
  })
  gender: PetGender;

  @Column({ type: 'real', nullable: true })
  weight: number | null;

  @Column({
    type: 'text',
    enum: WeightUnit,
    default: WeightUnit.KILOGRAMS,
  })
  weightUnit: WeightUnit;

  @Column({ type: 'text', nullable: true })
  photoUrl: string | null;

  @Column({
    type: 'text',
    default: PetHealthStatus.HEALTHY,
  })
  healthStatus: string;

  @Column({ type: 'text', nullable: true })
  medicalNotes: string | null;

  @Column()
  ownerId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ownerId' })
  owner: User;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
