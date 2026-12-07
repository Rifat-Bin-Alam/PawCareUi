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
import { Booking } from '../../bookings/entities/booking.entity';

export enum PaymentStatus {
  UNPAID = 'UNPAID',
  PENDING_GATEWAY = 'PENDING_GATEWAY',
  PAID = 'PAID',
  FAILED = 'FAILED',
  REFUNDED = 'REFUNDED',
  // Aliases kept for backwards compatibility
  PENDING = 'PENDING_GATEWAY',
  SUCCEEDED = 'PAID',
}

export enum PaymentProvider {
  SANDBOX = 'SANDBOX',
  STRIPE = 'STRIPE',
}

export enum PaymentMode {
  SIMULATED = 'SIMULATED',
  LIVE = 'LIVE',
}

@Entity('payments')
@Index(['bookingId'])
@Index(['ownerId'])
@Index(['status'])
@Index(['transactionReference'], { unique: true })
export class Payment {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  bookingId!: number;

  @ManyToOne(() => Booking, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'bookingId' })
  booking!: Booking;

  @Column()
  ownerId!: number;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'ownerId' })
  owner!: User;

  // Amount in the smallest currency unit (e.g., 150000 = BDT 1500.00)
  @Column({ type: 'integer' })
  amountMinor!: number;

  @Column({ type: 'real', default: 0 })
  amount!: number;

  @Column({ type: 'real', default: 0 })
  advanceAmount!: number;

  @Column({ length: 3 })
  currency!: string;

  @Column({
    type: 'text',
    default: PaymentStatus.PENDING_GATEWAY,
  })
  status!: PaymentStatus;

  @Column({
    type: 'text',
    default: PaymentProvider.SANDBOX,
  })
  provider!: PaymentProvider;

  @Column({
    type: 'text',
    default: PaymentMode.SIMULATED,
  })
  mode!: PaymentMode;

  @Column({ type: 'text', default: 'Sandbox Card' })
  method!: string;

  @Column({ type: 'text', nullable: true, unique: true })
  transactionReference!: string | null;

  @Column({ type: 'text', nullable: true, unique: true })
  receiptNumber!: string | null;

  @Column({ type: 'text', nullable: true })
  gatewaySignature!: string | null;

  @Column({ type: 'boolean', default: false })
  gatewayVerified!: boolean;

  @Column({ type: 'text', nullable: true, unique: true })
  paymentIntentId!: string | null;

  @Column({ type: 'text', nullable: true, unique: true })
  checkoutSessionId!: string | null;

  @Column({ type: 'text', nullable: true })
  failureReason!: string | null;

  @Column({ type: 'datetime', nullable: true })
  paidAt!: Date | null;

  @Column({ type: 'datetime', nullable: true })
  refundedAt!: Date | null;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
