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
import { Pet } from '../../pets/entities/pet.entity';
import { Service } from '../../services/entities/service.entity';
import { Department } from '../../departments/entities/department.entity';
import { TimeSlot } from '../../availability/entities/time-slot.entity';

export enum BookingStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  REJECTED = 'REJECTED',
  CANCELLED = 'CANCELLED',
  COMPLETED = 'COMPLETED',
}

export enum BookingPaymentStatus {
  UNPAID = 'UNPAID',
  PENDING_GATEWAY = 'PENDING_GATEWAY',
  PAID = 'PAID',
  FAILED = 'FAILED',
}

export enum CancellationRequestStatus {
  NONE = 'NONE',
  REQUESTED = 'REQUESTED',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export enum RefundStatus {
  NONE = 'NONE',
  REQUESTED = 'REQUESTED',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  PROCESSED = 'PROCESSED',
}

@Entity('bookings')
@Index(['ownerId'])
@Index(['providerId'])
@Index(['serviceId'])
@Index(['petId'])
@Index(['timeSlotId'])
@Index(['rebookedFromBookingId'])
@Index(['bookingRef'], { unique: true })
export class Booking {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'text', nullable: true })
  bookingRef: string | null;

  @Column()
  ownerId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ownerId' })
  owner: User;

  @Column()
  providerId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'providerId' })
  provider: User;

  @Column()
  petId: number;

  @ManyToOne(() => Pet, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'petId' })
  pet: Pet;

  @Column()
  serviceId: number;

  @ManyToOne(() => Service, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'serviceId' })
  service: Service;

  @Column({ type: 'integer', nullable: true })
  departmentId: number | null;

  @ManyToOne(() => Department, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'departmentId' })
  department: Department | null;

  @Column({ type: 'integer', nullable: true })
  timeSlotId: number | null;

  @ManyToOne(() => TimeSlot, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'timeSlotId' })
  timeSlot: TimeSlot | null;

  @Column({ type: 'date' })
  bookingDate: string;

  @Column({ type: 'text' })
  bookingTime: string;

  @Column({
    type: 'simple-enum',
    enum: BookingStatus,
    default: BookingStatus.PENDING,
  })
  status: BookingStatus;

  // Kept separate from BookingStatus; only server-verified gateway confirmation marks PAID.
  @Column({
    type: 'text',
    default: BookingPaymentStatus.UNPAID,
  })
  paymentStatus: BookingPaymentStatus;

  @Column({ type: 'real', default: 0 })
  totalAmount: number;

  @Column({ type: 'real', default: 0 })
  advanceAmount: number;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @Column({ type: 'text', nullable: true })
  symptomSummary: string | null;

  @Column({ type: 'integer', nullable: true })
  cancelledBy: number | null;

  @Column({ type: 'datetime', nullable: true })
  cancelledAt: Date | null;

  // Veterinarian/staff cancellation request and admin review
  @Column({
    type: 'simple-enum',
    enum: CancellationRequestStatus,
    default: CancellationRequestStatus.NONE,
  })
  cancellationRequestStatus: CancellationRequestStatus;

  @Column({ type: 'text', nullable: true })
  cancellationReason: string | null;

  @Column({ type: 'text', nullable: true })
  cancellationAdminNote: string | null;

  @Column({ type: 'integer', nullable: true })
  cancellationReviewedBy: number | null;

  @Column({ type: 'datetime', nullable: true })
  cancellationRequestedAt: Date | null;

  @Column({ type: 'datetime', nullable: true })
  cancellationReviewedAt: Date | null;

  // Owner refund request and admin processing
  @Column({
    type: 'simple-enum',
    enum: RefundStatus,
    default: RefundStatus.NONE,
  })
  refundStatus: RefundStatus;

  @Column({ type: 'text', nullable: true })
  refundReason: string | null;

  @Column({ type: 'text', nullable: true })
  refundAdminNote: string | null;

  @Column({ type: 'text', nullable: true })
  refundTransactionReference: string | null;

  @Column({ type: 'integer', nullable: true })
  refundReviewedBy: number | null;

  @Column({ type: 'datetime', nullable: true })
  refundRequestedAt: Date | null;

  @Column({ type: 'datetime', nullable: true })
  refundReviewedAt: Date | null;

  @Column({ type: 'datetime', nullable: true })
  refundProcessedAt: Date | null;

  // New booking linked to the cancelled original booking
  @Column({ type: 'integer', nullable: true })
  rebookedFromBookingId: number | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
