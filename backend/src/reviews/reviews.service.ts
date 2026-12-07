import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Review } from './entities/review.entity';
import { Booking, BookingStatus } from '../bookings/entities/booking.entity';
import { CreateReviewDto } from './dto/create-review.dto';

@Injectable()
export class ReviewsService {
  constructor(
    @InjectRepository(Review)
    private readonly reviewsRepository: Repository<Review>,
    @InjectRepository(Booking)
    private readonly bookingsRepository: Repository<Booking>,
  ) {}

  private sanitizeReview(r: Review) {
    return {
      ...r,
      owner: r.owner ? { id: r.owner.id, fullName: r.owner.fullName } : null,
      provider: r.provider
        ? { id: r.provider.id, fullName: r.provider.fullName }
        : null,
      service: r.service
        ? {
            id: r.service.id,
            name: r.service.name,
            category: r.service.category,
          }
        : null,
    };
  }

  async create(ownerId: number, dto: CreateReviewDto) {
    const booking = await this.bookingsRepository.findOne({
      where: { id: dto.bookingId },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.ownerId !== ownerId) {
      throw new ForbiddenException(
        'Only the owner of this booking may submit a review',
      );
    }

    if (booking.status !== BookingStatus.COMPLETED) {
      throw new BadRequestException(
        'Only completed bookings can be reviewed',
      );
    }

    const existing = await this.reviewsRepository.findOne({
      where: { bookingId: booking.id },
    });

    if (existing) {
      throw new ConflictException(
        'A review has already been submitted for this booking',
      );
    }

    const review = this.reviewsRepository.create({
      bookingId: booking.id,
      ownerId,
      providerId: booking.providerId,
      serviceId: booking.serviceId,
      rating: dto.rating,
      comment: dto.comment.trim(),
    });

    try {
      return await this.reviewsRepository.save(review);
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.toLowerCase().includes('unique')
      ) {
        throw new ConflictException(
          'A review has already been submitted for this booking',
        );
      }
      throw error;
    }
  }

  async findPublicReviews() {
    const reviews = await this.reviewsRepository.find({
      relations: { owner: true, provider: true, service: true },
      order: { createdAt: 'DESC' },
    });
    return reviews.map((r) => this.sanitizeReview(r));
  }

  async findByService(serviceId: number) {
    const reviews = await this.reviewsRepository.find({
      where: { serviceId },
      relations: { owner: true, provider: true, service: true },
      order: { createdAt: 'DESC' },
    });
    return reviews.map((r) => this.sanitizeReview(r));
  }

  async findByOwner(ownerId: number) {
    const reviews = await this.reviewsRepository.find({
      where: { ownerId },
      relations: { owner: true, provider: true, service: true },
      order: { createdAt: 'DESC' },
    });
    return reviews.map((r) => this.sanitizeReview(r));
  }

  async findAllForAdmin() {
    const reviews = await this.reviewsRepository.find({
      relations: { owner: true, provider: true, service: true, booking: true },
      order: { createdAt: 'DESC' },
    });
    return reviews.map((r) => this.sanitizeReview(r));
  }
}
