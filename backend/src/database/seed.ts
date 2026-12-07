import 'reflect-metadata';
import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import { AppDataSource } from './data-source';
import {
  Department,
  DepartmentSlug,
} from '../departments/entities/department.entity';
import { ServiceCategoryEntity } from '../departments/entities/service-category.entity';
import {
  User,
  UserRole,
  UserAccountStatus,
  ProviderApplicationStatus,
} from '../users/entities/user.entity';
import { StaffProfile } from '../users/entities/staff-profile.entity';
import {
  Pet,
  PetGender,
  PetHealthStatus,
  WeightUnit,
} from '../pets/entities/pet.entity';
import {
  Service,
  ServiceCategory,
} from '../services/entities/service.entity';
import { ProviderAvailability } from '../availability/entities/provider-availability.entity';
import {
  TimeSlot,
  TimeSlotStatus,
} from '../availability/entities/time-slot.entity';
import {
  Booking,
  BookingPaymentStatus,
  BookingStatus,
} from '../bookings/entities/booking.entity';
import {
  Payment,
  PaymentMode,
  PaymentProvider,
  PaymentStatus,
} from '../payments/entities/payment.entity';
import { MedicalRecord } from '../medical-records/entities/medical-record.entity';
import { Review } from '../reviews/entities/review.entity';
import {
  Notification,
  NotificationType,
} from '../notifications/entities/notification.entity';

function formatDateOffset(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

async function seed(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'Development demo seeding is disabled in production mode.',
    );
  }

  await AppDataSource.initialize();
  await AppDataSource.query('PRAGMA foreign_keys = ON;');
  await AppDataSource.runMigrations();

  try {
    const deptRepo = AppDataSource.getRepository(Department);
    const catRepo = AppDataSource.getRepository(ServiceCategoryEntity);
    const userRepo = AppDataSource.getRepository(User);
    const staffRepo = AppDataSource.getRepository(StaffProfile);
    const petRepo = AppDataSource.getRepository(Pet);
    const serviceRepo = AppDataSource.getRepository(Service);
    const availRepo = AppDataSource.getRepository(ProviderAvailability);
    const slotRepo = AppDataSource.getRepository(TimeSlot);
    const bookingRepo = AppDataSource.getRepository(Booking);
    const paymentRepo = AppDataSource.getRepository(Payment);
    const medRepo = AppDataSource.getRepository(MedicalRecord);
    const reviewRepo = AppDataSource.getRepository(Review);
    const notifRepo = AppDataSource.getRepository(Notification);

    // 1. Departments
    let vetDept = await deptRepo.findOne({
      where: { slug: DepartmentSlug.VETERINARY },
    });
    if (!vetDept) {
      vetDept = await deptRepo.save(
        deptRepo.create({
          name: 'Veterinary Department',
          slug: DepartmentSlug.VETERINARY,
          description:
            'Clinical checkups, vaccinations, diagnostics, and preventive pet medicine.',
          isActive: true,
        }),
      );
    }

    let groomingDept = await deptRepo.findOne({
      where: { slug: DepartmentSlug.GROOMING_AND_BOARDING },
    });
    if (!groomingDept) {
      groomingDept = await deptRepo.save(
        deptRepo.create({
          name: 'Grooming and Boarding Department',
          slug: DepartmentSlug.GROOMING_AND_BOARDING,
          description:
            'Hygienic grooming, spa baths, nail care, and safe overnight pet boarding.',
          isActive: true,
        }),
      );
    }

    // 2. Service Categories
    const categoriesSeed = [
      {
        name: 'Veterinary Checkup',
        code: ServiceCategory.VETERINARY,
        departmentId: vetDept.id,
        description: 'Medical consultations, diagnostics, and vaccinations.',
      },
      {
        name: 'Pet Wellness',
        code: ServiceCategory.WELLNESS,
        departmentId: vetDept.id,
        description: 'Routine wellness exams and nutrition consultations.',
      },
      {
        name: 'Grooming',
        code: ServiceCategory.GROOMING,
        departmentId: groomingDept.id,
        description: 'Bathing, coat styling, nail trimming, and hygiene.',
      },
      {
        name: 'Boarding',
        code: ServiceCategory.BOARDING,
        departmentId: groomingDept.id,
        description: 'Comfortable supervised overnight stays and daycare.',
      },
    ];

    const categoryMap = new Map<string, ServiceCategoryEntity>();
    for (const cat of categoriesSeed) {
      let existing = await catRepo.findOne({ where: { code: cat.code } });
      if (!existing) {
        existing = await catRepo.save(catRepo.create({ ...cat, isActive: true }));
      }
      categoryMap.set(cat.code, existing);
    }

    // 3. Development Demo Users (passwords always hashed with bcrypt)
    const demoPassword = process.env.DEV_SEED_PASSWORD || 'Pawcare123!';
    const saltRounds = Number(process.env.BCRYPT_SALT_ROUNDS) || 12;
    const hashedPassword = await bcrypt.hash(demoPassword, saltRounds);

    const ensureUser = async (data: {
      email: string;
      fullName: string;
      phone: string;
      role: UserRole;
      address?: string;
      bio?: string;
      specialty?: string;
      providerApplicationStatus?: ProviderApplicationStatus;
    }): Promise<User> => {
      let user = await userRepo.findOne({ where: { email: data.email } });
      if (!user) {
        user = await userRepo.save(
          userRepo.create({
            email: data.email,
            password: hashedPassword,
            fullName: data.fullName,
            phone: data.phone,
            role: data.role,
            accountStatus: UserAccountStatus.ACTIVE,
            isActive: true,
            address: data.address ?? 'Dhaka, Bangladesh',
            bio: data.bio ?? null,
            specialty: data.specialty ?? null,
            providerApplicationStatus:
              data.providerApplicationStatus ??
              ProviderApplicationStatus.NOT_APPLIED,
          }),
        );
      }
      return user;
    };

    const labonno = await ensureUser({
      email: 'labonno@gmail.com',
      fullName: 'Labonno',
      phone: '01711000001',
      role: UserRole.PET_OWNER,
      address: 'Uttara, Dhaka',
      bio: 'Loving pet parent to Coco and Max.',
    });

    const masum = await ensureUser({
      email: 'masum@gmail.com',
      fullName: 'Masum',
      phone: '01711000002',
      role: UserRole.VETERINARIAN,
      address: 'Banani Veterinary Wing, Dhaka',
      specialty: 'Small Animal Medicine & Preventive Care',
      bio: 'Licensed veterinarian specializing in canine and feline preventive health.',
      providerApplicationStatus: ProviderApplicationStatus.APPROVED,
    });

    const mini = await ensureUser({
      email: 'mini@gmail.com',
      fullName: 'Mini',
      phone: '01711000003',
      role: UserRole.SERVICE_STAFF,
      address: 'Dhanmondi Care Studio, Dhaka',
      specialty: 'Certified Pet Groomer & Boarding Coordinator',
      bio: 'Gentle handling and stress-free grooming and boarding care.',
      providerApplicationStatus: ProviderApplicationStatus.APPROVED,
    });

    const rifat = await ensureUser({
      email: 'rifat@gmail.com',
      fullName: 'Rifat',
      phone: '01711000004',
      role: UserRole.ADMIN,
      address: 'PawCare Hub HQ, Dhaka',
      bio: 'Platform Administrator overseeing operations and quality.',
    });

    // 4. Staff Profiles
    const ensureStaffProfile = async (
      user: User,
      departmentId: number,
      title: string,
      licenseNumber?: string,
      experienceYears?: number,
    ) => {
      const existing = await staffRepo.findOne({ where: { userId: user.id } });
      if (!existing) {
        await staffRepo.save(
          staffRepo.create({
            userId: user.id,
            departmentId,
            title,
            specialty: user.specialty,
            licenseNumber: licenseNumber ?? null,
            experienceYears: experienceYears ?? 5,
            clinicAddress: user.address,
            bio: user.bio,
            isAvailable: true,
          }),
        );
      }
    };

    await ensureStaffProfile(
      masum,
      vetDept.id,
      'Senior Veterinarian',
      'BVC-VET-2041',
      7,
    );
    await ensureStaffProfile(
      mini,
      groomingDept.id,
      'Lead Grooming & Boarding Specialist',
      undefined,
      4,
    );

    // 5. Services
    const serviceSeeds = [
      {
        name: 'General Veterinary Checkup',
        category: ServiceCategory.VETERINARY,
        description:
          'Comprehensive nose-to-tail physical examination, vitals check, and health consultation.',
        price: 800,
        advanceAmount: 300,
        durationMinutes: 30,
        providerId: masum.id,
        departmentId: vetDept.id,
      },
      {
        name: 'Vaccination & Immunization',
        category: ServiceCategory.VETERINARY,
        description:
          'Core rabies and booster vaccinations with digital immunization tracking.',
        price: 1200,
        advanceAmount: 400,
        durationMinutes: 30,
        providerId: masum.id,
        departmentId: vetDept.id,
      },
      {
        name: 'Preventive Wellness & Nutrition Consult',
        category: ServiceCategory.WELLNESS,
        description:
          'Tailored dietary plan, parasite screening, and senior pet wellness guidance.',
        price: 1000,
        advanceAmount: 300,
        durationMinutes: 45,
        providerId: masum.id,
        departmentId: vetDept.id,
      },
      {
        name: 'Full Pet Grooming & Spa',
        category: ServiceCategory.GROOMING,
        description:
          'Warm herbal bath, blow-dry, breed-standard haircut, nail trim, and ear cleaning.',
        price: 1500,
        advanceAmount: 500,
        durationMinutes: 60,
        providerId: mini.id,
        departmentId: groomingDept.id,
      },
      {
        name: 'Express Bath & Nail Trim',
        category: ServiceCategory.GROOMING,
        description:
          'Gentle coat wash, brushing, sanitary trim, and paw pad conditioning.',
        price: 750,
        advanceAmount: 250,
        durationMinutes: 30,
        providerId: mini.id,
        departmentId: groomingDept.id,
      },
      {
        name: 'Cozy Overnight Pet Boarding',
        category: ServiceCategory.BOARDING,
        description:
          'Climate-controlled private suite, supervised playtime, and scheduled meals.',
        price: 1800,
        advanceAmount: 600,
        durationMinutes: 120,
        providerId: mini.id,
        departmentId: groomingDept.id,
      },
    ];

    const createdServices: Service[] = [];
    for (const s of serviceSeeds) {
      let existing = await serviceRepo.findOne({
        where: { name: s.name, providerId: s.providerId },
      });
      if (!existing) {
        existing = await serviceRepo.save(
          serviceRepo.create({
            ...s,
            serviceCategoryId: categoryMap.get(s.category)?.id ?? null,
            isActive: true,
          }),
        );
      }
      createdServices.push(existing);
    }

    // 6. Weekly Availability for Masum and Mini
    for (const provider of [masum, mini]) {
      for (let day = 0; day <= 6; day++) {
        const existing = await availRepo.findOne({
          where: { providerId: provider.id, dayOfWeek: day },
        });
        if (!existing) {
          await availRepo.save(
            availRepo.create({
              providerId: provider.id,
              dayOfWeek: day,
              startTime: day === 5 ? '10:00' : '09:00',
              endTime: day === 5 ? '16:00' : '18:00',
              isAvailable: true,
            }),
          );
        }
      }
    }

    // 7. Explicit Time Slots for the next 7 days
    const vetCheckupService = createdServices[0];
    const groomingService = createdServices[3];

    const slotTimes = ['09:00', '10:00', '11:00', '14:00', '15:00', '16:00'];
    for (let offset = 1; offset <= 7; offset++) {
      const slotDate = formatDateOffset(offset);
      for (const startTime of slotTimes) {
        const [h, m] = startTime.split(':').map(Number);
        const endMinutes = h * 60 + m + 60;
        const endTime = `${String(Math.floor(endMinutes / 60)).padStart(2, '0')}:${String(endMinutes % 60).padStart(2, '0')}`;

        for (const [provider, dept, srv] of [
          [masum, vetDept, vetCheckupService],
          [mini, groomingDept, groomingService],
        ] as const) {
          const existingSlot = await slotRepo.findOne({
            where: {
              providerId: provider.id,
              slotDate,
              startTime,
            },
          });
          if (!existingSlot) {
            await slotRepo.save(
              slotRepo.create({
                providerId: provider.id,
                departmentId: dept.id,
                serviceId: srv.id,
                slotDate,
                startTime,
                endTime,
                status: TimeSlotStatus.AVAILABLE,
              }),
            );
          }
        }
      }
    }

    // 8. Pets for Labonno
    let coco = await petRepo.findOne({
      where: { name: 'Coco', ownerId: labonno.id },
    });
    if (!coco) {
      coco = await petRepo.save(
        petRepo.create({
          ownerId: labonno.id,
          name: 'Coco',
          species: 'cat',
          breed: 'Persian',
          age: 2,
          dateOfBirth: '2024-05-14',
          gender: PetGender.FEMALE,
          weight: 4.2,
          weightUnit: WeightUnit.KILOGRAMS,
          healthStatus: PetHealthStatus.HEALTHY,
          medicalNotes: 'Up to date on core vaccinations.',
        }),
      );
    }

    let max = await petRepo.findOne({
      where: { name: 'Max', ownerId: labonno.id },
    });
    if (!max) {
      max = await petRepo.save(
        petRepo.create({
          ownerId: labonno.id,
          name: 'Max',
          species: 'dog',
          breed: 'Golden Retriever',
          age: 3,
          dateOfBirth: '2023-08-20',
          gender: PetGender.MALE,
          weight: 28.5,
          weightUnit: WeightUnit.KILOGRAMS,
          healthStatus: PetHealthStatus.UNDER_TREATMENT,
          medicalNotes: 'Mild seasonal ear sensitivity; prefers gentle handling.',
        }),
      );
    }

    // 9. Sample Completed & Upcoming Bookings (idempotent check)
    const existingOwnerBookings = await bookingRepo.count({
      where: { ownerId: labonno.id },
    });

    if (existingOwnerBookings === 0) {
      const yesterday = formatDateOffset(-2);
      const tomorrow = formatDateOffset(1);
      const dayAfter = formatDateOffset(2);

      // Completed Vet Booking + Paid Payment + Medical Record + Review
      const completedVetSlot = await slotRepo.save(
        slotRepo.create({
          providerId: masum.id,
          departmentId: vetDept.id,
          serviceId: vetCheckupService.id,
          slotDate: yesterday,
          startTime: '10:00',
          endTime: '10:30',
          status: TimeSlotStatus.COMPLETED,
        }),
      );

      const completedBooking = await bookingRepo.save(
        bookingRepo.create({
          bookingRef: 'BK-20261205-VET01',
          ownerId: labonno.id,
          providerId: masum.id,
          petId: max.id,
          serviceId: vetCheckupService.id,
          departmentId: vetDept.id,
          timeSlotId: completedVetSlot.id,
          bookingDate: yesterday,
          bookingTime: '10:00',
          status: BookingStatus.COMPLETED,
          paymentStatus: BookingPaymentStatus.PAID,
          totalAmount: vetCheckupService.price,
          advanceAmount: vetCheckupService.advanceAmount,
          notes: 'Annual checkup and ear sensitivity follow-up.',
        }),
      );

      await paymentRepo.save(
        paymentRepo.create({
          bookingId: completedBooking.id,
          ownerId: labonno.id,
          amountMinor: Math.round(vetCheckupService.price * 100),
          amount: vetCheckupService.price,
          advanceAmount: vetCheckupService.advanceAmount,
          currency: 'BDT',
          status: PaymentStatus.PAID,
          provider: PaymentProvider.SANDBOX,
          mode: PaymentMode.SIMULATED,
          method: 'Sandbox bKash',
          transactionReference: 'TXN-SEED-20261205-001',
          receiptNumber: 'RCP-20261205-001',
          gatewayVerified: true,
          paidAt: new Date(Date.now() - 86400000 * 2),
        }),
      );

      await medRepo.save(
        medRepo.create({
          petId: max.id,
          bookingId: completedBooking.id,
          veterinarianId: masum.id,
          diagnosis: 'Mild seasonal otitis externa (left ear)',
          treatment: 'Gentle ear cleansing and prescribed topical ear drops for 7 days.',
          examinationNotes:
            'Temperature normal (38.5 C), heart/lungs clear. Left ear canal mildly erythematous.',
          prescription: 'Otic cleansing solution + soothing drops BID for 7 days',
          followUpAdvice:
            'Keep ears dry after baths and return for a quick recheck in 14 days.',
          followUpDate: formatDateOffset(12),
          petHealthStatus: PetHealthStatus.UNDER_TREATMENT,
          simplifiedSummary:
            'Max has mild redness/irritation in his left ear. Clean gently and apply drops twice daily for 7 days.',
          examinationDate: yesterday,
        }),
      );

      await reviewRepo.save(
        reviewRepo.create({
          bookingId: completedBooking.id,
          ownerId: labonno.id,
          providerId: masum.id,
          serviceId: vetCheckupService.id,
          rating: 5,
          comment:
            'Dr. Masum was super gentle with Max and explained the care routine clearly!',
        }),
      );

      // Upcoming Confirmed Grooming Booking
      const groomingSlot = await slotRepo.findOne({
        where: { providerId: mini.id, slotDate: tomorrow, startTime: '11:00' },
      });
      if (groomingSlot) {
        groomingSlot.status = TimeSlotStatus.RESERVED;
        await slotRepo.save(groomingSlot);
      }

      const upcomingGrooming = await bookingRepo.save(
        bookingRepo.create({
          bookingRef: 'BK-20261208-GRM01',
          ownerId: labonno.id,
          providerId: mini.id,
          petId: coco.id,
          serviceId: groomingService.id,
          departmentId: groomingDept.id,
          timeSlotId: groomingSlot?.id ?? null,
          bookingDate: tomorrow,
          bookingTime: '11:00',
          status: BookingStatus.CONFIRMED,
          paymentStatus: BookingPaymentStatus.PAID,
          totalAmount: groomingService.price,
          advanceAmount: groomingService.advanceAmount,
          notes: 'Please use hypoallergenic shampoo for Coco.',
        }),
      );

      await paymentRepo.save(
        paymentRepo.create({
          bookingId: upcomingGrooming.id,
          ownerId: labonno.id,
          amountMinor: Math.round(groomingService.price * 100),
          amount: groomingService.price,
          advanceAmount: groomingService.advanceAmount,
          currency: 'BDT',
          status: PaymentStatus.PAID,
          provider: PaymentProvider.SANDBOX,
          mode: PaymentMode.SIMULATED,
          method: 'Sandbox Card',
          transactionReference: 'TXN-SEED-20261207-002',
          receiptNumber: 'RCP-20261207-002',
          gatewayVerified: true,
          paidAt: new Date(),
        }),
      );

      // Upcoming Pending Vet Booking
      const pendingVetSlot = await slotRepo.findOne({
        where: { providerId: masum.id, slotDate: dayAfter, startTime: '14:00' },
      });
      if (pendingVetSlot) {
        pendingVetSlot.status = TimeSlotStatus.RESERVED;
        await slotRepo.save(pendingVetSlot);
      }

      const pendingVetBooking = await bookingRepo.save(
        bookingRepo.create({
          bookingRef: 'BK-20261209-VET02',
          ownerId: labonno.id,
          providerId: masum.id,
          petId: coco.id,
          serviceId: createdServices[1].id,
          departmentId: vetDept.id,
          timeSlotId: pendingVetSlot?.id ?? null,
          bookingDate: dayAfter,
          bookingTime: '14:00',
          status: BookingStatus.PENDING,
          paymentStatus: BookingPaymentStatus.UNPAID,
          totalAmount: createdServices[1].price,
          advanceAmount: createdServices[1].advanceAmount,
          notes: 'Annual booster shot.',
        }),
      );

      // Initial Notifications
      await notifRepo.save([
        notifRepo.create({
          userId: labonno.id,
          type: NotificationType.BOOKING_CONFIRMED,
          title: 'Grooming Appointment Confirmed',
          message: `Coco's Full Pet Grooming & Spa on ${tomorrow} at 11:00 is confirmed with Mini.`,
          bookingId: upcomingGrooming.id,
          isRead: false,
        }),
        notifRepo.create({
          userId: masum.id,
          type: NotificationType.BOOKING_CREATED,
          title: 'New Checkup Request',
          message: `Labonno requested Vaccination & Immunization for Coco on ${dayAfter} at 14:00.`,
          bookingId: pendingVetBooking.id,
          isRead: false,
        }),
        notifRepo.create({
          userId: mini.id,
          type: NotificationType.BOOKING_CONFIRMED,
          title: 'Upcoming Grooming Appointment',
          message: `Confirmed booking for Coco (${tomorrow} at 11:00).`,
          bookingId: upcomingGrooming.id,
          isRead: false,
        }),
        notifRepo.create({
          userId: rifat.id,
          type: NotificationType.GENERAL,
          title: 'PawCare Hub Ready',
          message: 'All departments, services, and demo accounts are seeded and active.',
          bookingId: null,
          isRead: false,
        }),
      ]);
    }

    console.log('Seed completed successfully!');
    console.log('Demo accounts (development only, password: Pawcare123!):');
    console.log('  PET_OWNER     -> labonno@gmail.com');
    console.log('  VETERINARIAN  -> masum@gmail.com');
    console.log('  SERVICE_STAFF -> mini@gmail.com');
    console.log('  ADMIN         -> rifat@gmail.com');
  } finally {
    await AppDataSource.destroy();
  }
}

seed().catch((error) => {
  console.error('Seed failed:', error);
  process.exitCode = 1;
});
