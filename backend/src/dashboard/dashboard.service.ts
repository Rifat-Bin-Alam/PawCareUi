import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  User,
  UserRole,
  ProviderApplicationStatus,
} from '../users/entities/user.entity';
import { Pet } from '../pets/entities/pet.entity';
import { Service } from '../services/entities/service.entity';
import {
  Booking,
  BookingStatus,
  CancellationRequestStatus,
} from '../bookings/entities/booking.entity';
import { Payment, PaymentStatus } from '../payments/entities/payment.entity';
import { Review } from '../reviews/entities/review.entity';
import { Department } from '../departments/entities/department.entity';

@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    @InjectRepository(Pet)
    private readonly petsRepository: Repository<Pet>,
    @InjectRepository(Service)
    private readonly servicesRepository: Repository<Service>,
    @InjectRepository(Booking)
    private readonly bookingsRepository: Repository<Booking>,
    @InjectRepository(Payment)
    private readonly paymentsRepository: Repository<Payment>,
    @InjectRepository(Review)
    private readonly reviewsRepository: Repository<Review>,
    @InjectRepository(Department)
    private readonly departmentsRepository: Repository<Department>,
  ) {}

  async getAdminAnalytics() {
    const [
      users,
      totalPets,
      services,
      bookings,
      payments,
      reviews,
      departments,
    ] = await Promise.all([
      this.usersRepository.find(),
      this.petsRepository.count(),
      this.servicesRepository.find(),
      this.bookingsRepository.find({
        relations: { service: true, department: true },
        order: { createdAt: 'DESC' },
      }),
      this.paymentsRepository.find({ order: { createdAt: 'ASC' } }),
      this.reviewsRepository.find(),
      this.departmentsRepository.find(),
    ]);

    const totalUsers = users.length;
    const totalPetOwners = users.filter(
      (u) => u.role === UserRole.PET_OWNER,
    ).length;
    const totalVeterinarians = users.filter(
      (u) => u.role === UserRole.VETERINARIAN,
    ).length;
    const totalServiceStaff = users.filter(
      (u) =>
        u.role === UserRole.SERVICE_STAFF ||
        u.role === UserRole.SERVICE_PROVIDER,
    ).length;
    const pendingProviderApplications = users.filter(
      (u) => u.providerApplicationStatus === ProviderApplicationStatus.PENDING,
    ).length;

    const totalBookings = bookings.length;
    const pendingBookings = bookings.filter(
      (b) => b.status === BookingStatus.PENDING,
    ).length;
    const confirmedBookings = bookings.filter(
      (b) => b.status === BookingStatus.CONFIRMED,
    ).length;
    const completedBookings = bookings.filter(
      (b) => b.status === BookingStatus.COMPLETED,
    ).length;
    const cancelledBookings = bookings.filter(
      (b) => b.status === BookingStatus.CANCELLED,
    ).length;
    const pendingCancellations = bookings.filter(
      (b) =>
        b.cancellationRequestStatus === CancellationRequestStatus.REQUESTED,
    ).length;

    const paidPayments = payments.filter(
      (p) => p.status === PaymentStatus.PAID,
    );
    const totalRevenue = paidPayments.reduce(
      (sum, p) => sum + Number(p.amount || p.amountMinor / 100),
      0,
    );

    const avgRating =
      reviews.length > 0
        ? Math.round(
            (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10,
          ) / 10
        : 0;

    // Revenue trends by YYYY-MM
    const revenueTrendMap = new Map<string, number>();
    for (const p of paidPayments) {
      const dateObj = p.paidAt ? new Date(p.paidAt) : new Date(p.createdAt);
      const monthKey = dateObj.toISOString().slice(0, 7);
      const amt = Number(p.amount || p.amountMinor / 100);
      revenueTrendMap.set(
        monthKey,
        (revenueTrendMap.get(monthKey) ?? 0) + amt,
      );
    }
    const revenueTrends = Array.from(revenueTrendMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, revenue]) => ({ month, revenue }));

    // Booking trends by YYYY-MM
    const bookingTrendMap = new Map<string, number>();
    for (const b of bookings) {
      const monthKey = (b.bookingDate || new Date(b.createdAt).toISOString()).slice(0, 7);
      bookingTrendMap.set(
        monthKey,
        (bookingTrendMap.get(monthKey) ?? 0) + 1,
      );
    }
    const bookingTrends = Array.from(bookingTrendMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, count]) => ({ month, count }));

    // Bookings by department
    const deptNameById = new Map(departments.map((d) => [d.id, d.name]));
    const deptCounts = new Map<string, number>();
    for (const d of departments) {
      deptCounts.set(d.name, 0);
    }
    for (const b of bookings) {
      const deptName =
        b.department?.name ||
        (b.departmentId ? deptNameById.get(b.departmentId) : undefined) ||
        (b.service?.category === 'VETERINARY' || b.service?.category === 'WELLNESS'
          ? 'Veterinary Department'
          : 'Grooming and Boarding Department');
      deptCounts.set(deptName, (deptCounts.get(deptName) ?? 0) + 1);
    }
    const bookingsByDepartment = Array.from(deptCounts.entries()).map(
      ([department, count]) => ({ department, count }),
    );

    // Bookings by status
    const bookingsByStatus = [
      { status: 'PENDING', count: pendingBookings },
      { status: 'CONFIRMED', count: confirmedBookings },
      { status: 'COMPLETED', count: completedBookings },
      { status: 'CANCELLED', count: cancelledBookings },
    ];

    // Popular services
    const serviceBookingCounts = new Map<
      number,
      { serviceId: number; name: string; category: string; count: number; revenue: number }
    >();
    for (const s of services) {
      serviceBookingCounts.set(s.id, {
        serviceId: s.id,
        name: s.name,
        category: s.category,
        count: 0,
        revenue: 0,
      });
    }
    for (const b of bookings) {
      const entry = serviceBookingCounts.get(b.serviceId);
      if (entry) {
        entry.count += 1;
        if (b.paymentStatus === 'PAID' && b.status !== BookingStatus.CANCELLED) {
          entry.revenue += Number(b.totalAmount || b.service?.price || 0);
        }
      }
    }
    const popularServices = Array.from(serviceBookingCounts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    return {
      summary: {
        totalUsers,
        totalPetOwners,
        totalVeterinarians,
        totalServiceStaff,
        totalPets,
        totalServices: services.filter((s) => s.isActive).length,
        totalBookings,
        pendingBookings,
        confirmedBookings,
        completedBookings,
        cancelledBookings,
        pendingCancellations,
        pendingProviderApplications,
        totalRevenue,
        totalReviews: reviews.length,
        avgRating,
      },
      charts: {
        revenueTrends,
        bookingTrends,
        bookingsByDepartment,
        bookingsByStatus,
        popularServices,
      },
    };
  }
}
