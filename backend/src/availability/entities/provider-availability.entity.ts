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

@Entity('provider_availabilities')
@Index(['providerId', 'dayOfWeek'], { unique: true })
export class ProviderAvailability {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  providerId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'providerId' })
  provider: User;

  // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  @Column({ type: 'integer' })
  dayOfWeek: number;

  // HH:mm format
  @Column({ type: 'text' })
  startTime: string;

  // HH:mm format
  @Column({ type: 'text' })
  endTime: string;

  @Column({ default: true })
  isAvailable: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
