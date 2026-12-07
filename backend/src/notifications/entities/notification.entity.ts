
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';

export enum NotificationType {
  BOOKING_CREATED = 'BOOKING_CREATED',
  BOOKING_CONFIRMED = 'BOOKING_CONFIRMED',
  BOOKING_REJECTED = 'BOOKING_REJECTED',
  BOOKING_CANCELLED = 'BOOKING_CANCELLED',
  CANCELLATION_REJECTED = 'CANCELLATION_REJECTED',
  BOOKING_COMPLETED = 'BOOKING_COMPLETED',
  CANCELLATION_REQUESTED = 'CANCELLATION_REQUESTED',
  REFUND_UPDATED = 'REFUND_UPDATED',
  PAYMENT_UPDATED = 'PAYMENT_UPDATED',
  GENERAL = 'GENERAL',
}

@Entity('notifications')
@Index(['userId', 'createdAt'])
@Index(['userId', 'isRead'])
export class Notification {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'integer' })
  userId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column({ type: 'text' })
  type: NotificationType;

  @Column({ type: 'text' })
  title: string;

  @Column({ type: 'text' })
  message: string;

  @Column({ type: 'boolean', default: false })
  isRead: boolean;

  @Column({ type: 'integer', nullable: true })
  bookingId: number | null;

  @CreateDateColumn()
  createdAt: Date;
}
