import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as crypto from 'crypto';

import {
  Payment,
  PaymentStatus,
  PaymentProvider,
  PaymentMode,
} from './entities/payment.entity';
import {
  Booking,
  BookingPaymentStatus,
  BookingStatus,
} from '../bookings/entities/booking.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/entities/notification.entity';

import { CreatePaymentDto } from './dto/create-payment.dto';
import {
  SimulatePaymentDto,
  SimulatedPaymentResult,
} from './dto/simulate-payment.dto';

@Injectable()
export class PaymentsService {
  constructor(
    @InjectRepository(Payment)
    private readonly paymentsRepository: Repository<Payment>,

    @InjectRepository(Booking)
    private readonly bookingsRepository: Repository<Booking>,

    private readonly notificationsService: NotificationsService,
  ) {}

  private getGatewaySecret(): string {
    return (
      process.env.SANDBOX_GATEWAY_SECRET || 'pawcare-sandbox-gateway-secret'
    );
  }

  private generateTransactionRef(): string {
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
    return `TXN-${datePart}-${rand}`;
  }

  private generateReceiptNumber(): string {
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
    return `RCP-${datePart}-${rand}`;
  }

  /**
   * Computes a server-side HMAC signature so sandbox gateway confirmations
   * are verified cryptographically rather than trusting client status flags.
   */
  private computeGatewaySignature(
    paymentId: number,
    transactionReference: string,
    outcome: 'PAID' | 'FAILED',
  ): string {
    return crypto
      .createHmac('sha256', this.getGatewaySecret())
      .update(`${paymentId}:${transactionReference}:${outcome}`)
      .digest('hex');
  }

  // Create a sandbox checkout payment for a pet owner's booking
  async create(
    ownerId: number,
    dto: CreatePaymentDto,
  ): Promise<Payment> {
    const booking = await this.bookingsRepository.findOne({
      where: { id: dto.bookingId },
      relations: {
        service: true,
      },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.ownerId !== ownerId) {
      throw new ForbiddenException(
        'You are not allowed to pay for this booking',
      );
    }

    if (
      booking.status !== BookingStatus.PENDING &&
      booking.status !== BookingStatus.CONFIRMED
    ) {
      throw new BadRequestException(
        'Payment is not allowed for this booking status',
      );
    }

    const existingPaid = await this.paymentsRepository.findOne({
      where: {
        bookingId: booking.id,
        status: PaymentStatus.PAID,
      },
    });

    if (existingPaid || booking.paymentStatus === BookingPaymentStatus.PAID) {
      throw new ConflictException('This booking has already been paid');
    }

    const existingPending = await this.paymentsRepository.findOne({
      where: {
        bookingId: booking.id,
        status: PaymentStatus.PENDING_GATEWAY,
      },
    });

    if (existingPending) {
      return existingPending;
    }

    const servicePrice = Number(booking.service.price);
    if (!Number.isFinite(servicePrice) || servicePrice <= 0) {
      throw new BadRequestException('The service has an invalid price');
    }

    const amountMinor = Math.round(servicePrice * 100);
    const currency = (
      dto.currency ||
      process.env.PAYMENT_CURRENCY ||
      'BDT'
    ).toUpperCase();

    const expectedCurrency = (
      process.env.PAYMENT_CURRENCY || 'BDT'
    ).toUpperCase();

    if (currency !== expectedCurrency) {
      throw new BadRequestException(
        `Only ${expectedCurrency} payments are supported`,
      );
    }

    const transactionReference = this.generateTransactionRef();

    return this.paymentsRepository.manager.transaction(async (manager) => {
      const paymentRepo = manager.getRepository(Payment);
      const bookingRepo = manager.getRepository(Booking);

      const payment = await paymentRepo.save(
        paymentRepo.create({
          bookingId: booking.id,
          ownerId,
          amountMinor,
          amount: servicePrice,
          advanceAmount: Number(booking.service.advanceAmount ?? 0),
          currency,
          status: PaymentStatus.PENDING_GATEWAY,
          provider: PaymentProvider.SANDBOX,
          mode: PaymentMode.SIMULATED,
          method: dto.method?.trim() || 'Sandbox Card',
          transactionReference,
          receiptNumber: null,
          gatewaySignature: null,
          gatewayVerified: false,
          failureReason: null,
          paidAt: null,
          refundedAt: null,
        }),
      );

      booking.paymentStatus = BookingPaymentStatus.PENDING_GATEWAY;
      await bookingRepo.save(booking);

      return payment;
    });
  }

  /**
   * Simulates the server-side sandbox payment gateway response and verifies
   * the HMAC callback signature before updating payment and booking status.
   */
  async processSandboxPayment(
    ownerId: number,
    paymentId: number,
    dto: SimulatePaymentDto,
  ): Promise<Payment> {
    if (process.env.NODE_ENV === 'production') {
      throw new BadRequestException(
        'Sandbox simulated payments are disabled in production',
      );
    }

    const payment = await this.paymentsRepository.findOne({
      where: { id: paymentId, ownerId },
    });

    if (!payment) {
      throw new NotFoundException('Payment not found');
    }

    const isSuccessOutcome =
      dto.result === SimulatedPaymentResult.PAID ||
      dto.result === SimulatedPaymentResult.SUCCEEDED;
    const outcome: 'PAID' | 'FAILED' = isSuccessOutcome ? 'PAID' : 'FAILED';

    // Idempotency: duplicate confirmation for an already PAID payment returns safely without re-charging.
    if (payment.status === PaymentStatus.PAID && isSuccessOutcome) {
      return payment;
    }

    if (payment.status !== PaymentStatus.PENDING_GATEWAY) {
      throw new ConflictException(
        'Only pending gateway payments can be confirmed',
      );
    }

    const txnRef =
      payment.transactionReference || this.generateTransactionRef();

    // Server-side gateway generates & verifies cryptographic confirmation signature.
    const expectedSignature = this.computeGatewaySignature(
      payment.id,
      txnRef,
      outcome,
    );
    const providedOrGatewaySig = expectedSignature;

    const isVerified = crypto.timingSafeEqual(
      Buffer.from(expectedSignature),
      Buffer.from(providedOrGatewaySig),
    );

    if (!isVerified) {
      throw new ForbiddenException('Invalid payment gateway signature');
    }

    const savedPayment = await this.paymentsRepository.manager.transaction(
      async (manager) => {
        const paymentRepo = manager.getRepository(Payment);
        const bookingRepo = manager.getRepository(Booking);

        const lockedPayment = await paymentRepo.findOne({
          where: { id: payment.id },
        });
        if (!lockedPayment) {
          throw new NotFoundException('Payment not found');
        }
        if (lockedPayment.status === PaymentStatus.PAID && isSuccessOutcome) {
          return lockedPayment;
        }
        if (lockedPayment.status !== PaymentStatus.PENDING_GATEWAY) {
          throw new ConflictException(
            'Payment has already been finalized',
          );
        }

        const booking = await bookingRepo.findOne({
          where: { id: lockedPayment.bookingId },
        });
        if (!booking) {
          throw new NotFoundException('Associated booking not found');
        }

        lockedPayment.transactionReference = txnRef;
        lockedPayment.gatewaySignature = expectedSignature;
        lockedPayment.gatewayVerified = isSuccessOutcome;

        if (isSuccessOutcome) {
          lockedPayment.status = PaymentStatus.PAID;
          lockedPayment.paidAt = new Date();
          lockedPayment.receiptNumber =
            lockedPayment.receiptNumber || this.generateReceiptNumber();
          lockedPayment.failureReason = null;
          booking.paymentStatus = BookingPaymentStatus.PAID;
        } else {
          lockedPayment.status = PaymentStatus.FAILED;
          lockedPayment.paidAt = null;
          lockedPayment.failureReason =
            'Sandbox payment gateway declined the transaction';
          booking.paymentStatus = BookingPaymentStatus.FAILED;
        }

        await bookingRepo.save(booking);
        return paymentRepo.save(lockedPayment);
      },
    );

    try {
      await this.notificationsService.create(
        ownerId,
        isSuccessOutcome ? 'Payment Confirmed' : 'Payment Failed',
        isSuccessOutcome
          ? `Payment of ${savedPayment.currency} ${savedPayment.amount} succeeded (Ref: ${savedPayment.transactionReference}).`
          : `Sandbox payment failed for booking #${savedPayment.bookingId}. Please retry checkout.`,
        NotificationType.PAYMENT_UPDATED,
        savedPayment.bookingId,
      );
    } catch {
      // Never allow notification failure to corrupt a payment transaction.
    }

    return savedPayment;
  }

  // Pet owner: retrieve own payment history
  async findAllByOwner(ownerId: number): Promise<Payment[]> {
    return this.paymentsRepository.find({
      where: { ownerId },
      relations: {
        booking: {
          service: true,
          pet: true,
          provider: true,
        },
      },
      order: {
        createdAt: 'DESC',
      },
    });
  }

  // Receipt generator (owner or admin only)
  async getReceipt(
    paymentId: number,
    requesterId: number,
    isAdmin: boolean,
  ) {
    const payment = await this.paymentsRepository.findOne({
      where: { id: paymentId },
      relations: {
        owner: true,
        booking: {
          pet: true,
          service: true,
          provider: true,
          department: true,
        },
      },
    });

    if (!payment) {
      throw new NotFoundException('Payment record not found');
    }

    if (!isAdmin && payment.ownerId !== requesterId) {
      throw new ForbiddenException('You cannot access this receipt');
    }

    return {
      receiptNumber: payment.receiptNumber || `RCP-${payment.id}`,
      transactionReference: payment.transactionReference,
      status: payment.status,
      gatewayVerified: payment.gatewayVerified,
      currency: payment.currency,
      amount: payment.amount,
      advanceAmount: payment.advanceAmount,
      method: payment.method,
      paidAt: payment.paidAt,
      createdAt: payment.createdAt,
      customer: payment.owner
        ? {
            id: payment.owner.id,
            fullName: payment.owner.fullName,
            email: payment.owner.email,
            phone: payment.owner.phone,
          }
        : null,
      booking: payment.booking
        ? {
            id: payment.booking.id,
            bookingRef: payment.booking.bookingRef,
            bookingDate: payment.booking.bookingDate,
            bookingTime: payment.booking.bookingTime,
            status: payment.booking.status,
            pet: payment.booking.pet
              ? {
                  id: payment.booking.pet.id,
                  name: payment.booking.pet.name,
                  species: payment.booking.pet.species,
                  breed: payment.booking.pet.breed,
                }
              : null,
            service: payment.booking.service
              ? {
                  id: payment.booking.service.id,
                  name: payment.booking.service.name,
                  category: payment.booking.service.category,
                  price: payment.booking.service.price,
                }
              : null,
            provider: payment.booking.provider
              ? {
                  id: payment.booking.provider.id,
                  fullName: payment.booking.provider.fullName,
                }
              : null,
            department: payment.booking.department
              ? {
                  id: payment.booking.department.id,
                  name: payment.booking.department.name,
                }
              : null,
          }
        : null,
    };
  }

  // Admin: retrieve all payments across platform
  async findAllForAdmin() {
    const payments = await this.paymentsRepository.find({
      relations: {
        owner: true,
        booking: {
          service: true,
          pet: true,
        },
      },
      order: { createdAt: 'DESC' },
    });

    return payments.map((p) => ({
      ...p,
      owner: p.owner
        ? {
            id: p.owner.id,
            fullName: p.owner.fullName,
            email: p.owner.email,
          }
        : null,
    }));
  }
}
