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
import { Booking } from './booking.entity';
import { User } from '../../users/entities/user.entity';
import { TimeSlot } from '../../availability/entities/time-slot.entity';

export enum RescheduleRequestStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

@Entity('reschedule_requests')
@Index(['bookingId'])
@Index(['requestedById'])
@Index(['status'])
export class RescheduleRequest {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  bookingId: number;

  @ManyToOne(() => Booking, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'bookingId' })
  booking: Booking;

  @Column()
  requestedById: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'requestedById' })
  requestedBy: User;

  @Column({ type: 'integer', nullable: true })
  newTimeSlotId: number | null;

  @ManyToOne(() => TimeSlot, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'newTimeSlotId' })
  newTimeSlot: TimeSlot | null;

  @Column({ type: 'date' })
  requestedDate: string;

  @Column({ type: 'text' })
  requestedTime: string;

  @Column({ type: 'text', nullable: true })
  reason: string | null;

  @Column({
    type: 'text',
    default: RescheduleRequestStatus.PENDING,
  })
  status: RescheduleRequestStatus;

  @Column({ type: 'integer', nullable: true })
  reviewedById: number | null;

  @Column({ type: 'text', nullable: true })
  reviewNote: string | null;

  @Column({ type: 'datetime', nullable: true })
  reviewedAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
