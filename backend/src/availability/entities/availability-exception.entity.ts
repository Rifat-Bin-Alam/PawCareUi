import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm';

import { User } from '../../users/entities/user.entity';

@Entity('availability_exceptions')
@Index(['providerId', 'exceptionDate'], { unique: true })
export class AvailabilityException {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  providerId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'providerId' })
  provider: User;

  @Column({ type: 'date' })
  exceptionDate: string;

  // true = provider is unavailable for the entire date
  @Column({ default: true })
  isUnavailable: boolean;

  // Optional special working hours
  @Column({ type: 'text', nullable: true })
  startTime: string | null;

  @Column({ type: 'text', nullable: true })
  endTime: string | null;

  @Column({ type: 'text', nullable: true })
  reason: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
