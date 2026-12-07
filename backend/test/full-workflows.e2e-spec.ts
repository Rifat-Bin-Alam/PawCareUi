import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { App } from 'supertest/types';

import { AppModule } from './../src/app.module';
import {
  User,
  UserRole,
  UserAccountStatus,
  ProviderApplicationStatus,
} from './../src/users/entities/user.entity';
import { Department, DepartmentSlug } from './../src/departments/entities/department.entity';

describe('PawCare Hub Full Workflows & Security (e2e)', () => {
  let app: INestApplication<App>;
  let userRepo: Repository<User>;
  let deptRepo: Repository<Department>;

  let adminToken: string;
  let vetToken: string;
  let staffToken: string;
  let owner1Token: string;
  let owner2Token: string;

  let vetDeptId: number;
  let groomingDeptId: number;
  let vetServiceId: number;
  let groomingServiceId: number;
  let owner1PetId: number;

  const futureDate = (daysAhead: number) => {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    return d.toISOString().slice(0, 10);
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    userRepo = app.get<Repository<User>>(getRepositoryToken(User));
    deptRepo = app.get<Repository<Department>>(getRepositoryToken(Department));

    // Seed departments
    const vetDept = await deptRepo.save(
      deptRepo.create({
        name: 'Veterinary Department',
        slug: DepartmentSlug.VETERINARY,
        description: 'Medical care',
        isActive: true,
      }),
    );
    const groomingDept = await deptRepo.save(
      deptRepo.create({
        name: 'Grooming and Boarding Department',
        slug: DepartmentSlug.GROOMING_AND_BOARDING,
        description: 'Grooming & boarding',
        isActive: true,
      }),
    );
    vetDeptId = vetDept.id;
    groomingDeptId = groomingDept.id;

    // Provision Admin, Vet, and Service Staff directly (public registration only allows PET_OWNER)
    const passwordHash = await bcrypt.hash('Pawcare123!', 10);
    await userRepo.save([
      userRepo.create({
        email: 'admin-e2e@pawcare.local',
        password: passwordHash,
        fullName: 'Rifat Admin',
        phone: '01711000010',
        role: UserRole.ADMIN,
        accountStatus: UserAccountStatus.ACTIVE,
        isActive: true,
      }),
      userRepo.create({
        email: 'vet-e2e@pawcare.local',
        password: passwordHash,
        fullName: 'Dr. Masum',
        phone: '01711000011',
        role: UserRole.VETERINARIAN,
        accountStatus: UserAccountStatus.ACTIVE,
        isActive: true,
        providerApplicationStatus: ProviderApplicationStatus.APPROVED,
      }),
      userRepo.create({
        email: 'staff-e2e@pawcare.local',
        password: passwordHash,
        fullName: 'Mini Staff',
        phone: '01711000012',
        role: UserRole.SERVICE_STAFF,
        accountStatus: UserAccountStatus.ACTIVE,
        isActive: true,
        providerApplicationStatus: ProviderApplicationStatus.APPROVED,
      }),
    ]);

    adminToken = (
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'admin-e2e@pawcare.local', password: 'Pawcare123!' })
        .expect(201)
    ).body.accessToken;

    vetToken = (
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'vet-e2e@pawcare.local', password: 'Pawcare123!' })
        .expect(201)
    ).body.accessToken;

    staffToken = (
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'staff-e2e@pawcare.local', password: 'Pawcare123!' })
        .expect(201)
    ).body.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it('Scenario 1 & Auth: Public registration forces PET_OWNER, prevents duplicates, creates pet & services & slots', async () => {
    const reg1 = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'owner1@pawcare.local',
        password: 'Pawcare123!',
        fullName: 'Labonno Owner',
        phone: '01711000021',
      })
      .expect(201);

    expect(reg1.body.accessToken).toBeDefined();
    expect(reg1.body.user.role).toBe(UserRole.PET_OWNER);
    owner1Token = reg1.body.accessToken;

    // Duplicate email rejected
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'owner1@pawcare.local',
        password: 'Pawcare123!',
        fullName: 'Duplicate',
        phone: '01711000022',
      })
      .expect(409);

    // Owner 2 registers
    const reg2 = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'owner2@pawcare.local',
        password: 'Pawcare123!',
        fullName: 'Second Owner',
        phone: '01711000023',
      })
      .expect(201);
    owner2Token = reg2.body.accessToken;

    // Owner 1 creates a pet with sensitive medicalNotes
    const petRes = await request(app.getHttpServer())
      .post('/pets')
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({
        name: 'Coco',
        species: 'cat',
        breed: 'Persian',
        age: 2,
        gender: 'FEMALE',
        weight: 4.2,
        medicalNotes: 'CONFIDENTIAL CLINICAL NOTE: Mild asthma',
      })
      .expect(201);
    owner1PetId = petRes.body.id;

    // Owner 2 cannot view Owner 1's pet
    await request(app.getHttpServer())
      .get(`/pets/${owner1PetId}`)
      .set('Authorization', `Bearer ${owner2Token}`)
      .expect(404);

    // Vet creates veterinary service + schedule + explicit slot
    const vetSrv = await request(app.getHttpServer())
      .post('/services')
      .set('Authorization', `Bearer ${vetToken}`)
      .send({
        name: 'General Vet Checkup',
        category: 'VETERINARY',
        description: 'Full veterinary examination',
        price: 800,
        advanceAmount: 300,
        durationMinutes: 30,
        departmentId: vetDeptId,
      })
      .expect(201);
    vetServiceId = vetSrv.body.id;

    // Service staff creates grooming service (and cannot create VETERINARY service)
    await request(app.getHttpServer())
      .post('/services')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        name: 'Unauthorized Vet',
        category: 'VETERINARY',
        description: 'Should be blocked',
        price: 500,
        durationMinutes: 30,
      })
      .expect(403);

    const groomSrv = await request(app.getHttpServer())
      .post('/services')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        name: 'Spa Grooming',
        category: 'GROOMING',
        description: 'Bath & trim',
        price: 1500,
        advanceAmount: 500,
        durationMinutes: 60,
        departmentId: groomingDeptId,
      })
      .expect(201);
    groomingServiceId = groomSrv.body.id;

    // Configure weekly schedules for next 3 days
    for (let offset = 1; offset <= 3; offset++) {
      const d = new Date(`${futureDate(offset)}T00:00:00`);
      await request(app.getHttpServer())
        .post('/availability/schedule')
        .set('Authorization', `Bearer ${vetToken}`)
        .send({
          dayOfWeek: d.getDay(),
          startTime: '09:00',
          endTime: '18:00',
          isAvailable: true,
        });
      await request(app.getHttpServer())
        .post('/availability/schedule')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          dayOfWeek: d.getDay(),
          startTime: '09:00',
          endTime: '18:00',
          isAvailable: true,
        });
    }

    // Public catalog and FAQ work without authentication
    const publicServices = await request(app.getHttpServer())
      .get('/services/catalog')
      .expect(200);
    expect(publicServices.body.length).toBeGreaterThanOrEqual(2);

    const faqRes = await request(app.getHttpServer()).get('/faq').expect(200);
    expect(faqRes.body.items.length).toBeGreaterThanOrEqual(6);
  });

  it('Scenario 2: Double-booking prevention blocks second user on the same time slot', async () => {
    const targetDate = futureDate(1);

    // Owner 2 creates a pet too
    const pet2Res = await request(app.getHttpServer())
      .post('/pets')
      .set('Authorization', `Bearer ${owner2Token}`)
      .send({ name: 'Milo', species: 'dog', gender: 'MALE' })
      .expect(201);

    // Owner 1 books 10:00
    const b1 = await request(app.getHttpServer())
      .post('/bookings')
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({
        petId: owner1PetId,
        serviceId: vetServiceId,
        bookingDate: targetDate,
        bookingTime: '10:00',
      })
      .expect(201);
    expect(b1.body.bookingRef).toMatch(/^BK-/);

    // Owner 2 tries to book same slot 10:00 -> 409 Conflict
    await request(app.getHttpServer())
      .post('/bookings')
      .set('Authorization', `Bearer ${owner2Token}`)
      .send({
        petId: pet2Res.body.id,
        serviceId: vetServiceId,
        bookingDate: targetDate,
        bookingTime: '10:00',
      })
      .expect(409);
  });

  it('Scenario 3 & 4: Sandbox payment success + receipt + idempotency + failed payment safety', async () => {
    const targetDate = futureDate(2);
    const bSuccess = await request(app.getHttpServer())
      .post('/bookings')
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({
        petId: owner1PetId,
        serviceId: vetServiceId,
        bookingDate: targetDate,
        bookingTime: '11:00',
      })
      .expect(201);

    // Initiate sandbox checkout
    const payInit = await request(app.getHttpServer())
      .post('/payments')
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({ bookingId: bSuccess.body.id, currency: 'BDT', method: 'Sandbox bKash' })
      .expect(201);
    expect(payInit.body.status).toBe('PENDING_GATEWAY');

    // Verify PAID outcome
    const payConfirm = await request(app.getHttpServer())
      .post(`/payments/${payInit.body.id}/verify`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({ result: 'PAID' })
      .expect(201);
    expect(payConfirm.body.status).toBe('PAID');
    expect(payConfirm.body.gatewayVerified).toBe(true);

    // Idempotent duplicate PAID confirmation does not fail or double-charge
    const payDup = await request(app.getHttpServer())
      .post(`/payments/${payInit.body.id}/verify`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({ result: 'PAID' })
      .expect(201);
    expect(payDup.body.transactionReference).toBe(payConfirm.body.transactionReference);

    // Receipt generated
    const receipt = await request(app.getHttpServer())
      .get(`/payments/${payInit.body.id}/receipt`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .expect(200);
    expect(receipt.body.receiptNumber).toBeDefined();

    // Failed payment does NOT mark booking PAID
    const bFail = await request(app.getHttpServer())
      .post('/bookings')
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({
        petId: owner1PetId,
        serviceId: vetServiceId,
        bookingDate: targetDate,
        bookingTime: '12:00',
      })
      .expect(201);

    const payFailInit = await request(app.getHttpServer())
      .post('/payments')
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({ bookingId: bFail.body.id, currency: 'BDT' })
      .expect(201);

    const payFailRes = await request(app.getHttpServer())
      .post(`/payments/${payFailInit.body.id}/verify`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({ result: 'FAILED' })
      .expect(201);
    expect(payFailRes.body.status).toBe('FAILED');

    const bookingAfterFail = await request(app.getHttpServer())
      .get(`/bookings/${bFail.body.id}`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .expect(200);
    expect(bookingAfterFail.body.paymentStatus).toBe('FAILED');
  });

  it('Scenario 5, 6, 7 & 9: Vet clinical workflow, medical record privacy, service staff isolation & reviews', async () => {
    const targetDate = futureDate(2);
    const vetBooking = await request(app.getHttpServer())
      .post('/bookings')
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({
        petId: owner1PetId,
        serviceId: vetServiceId,
        bookingDate: targetDate,
        bookingTime: '14:00',
        symptomSummary: 'Mild sneezing since yesterday',
      })
      .expect(201);

    // Vet accepts booking
    await request(app.getHttpServer())
      .patch(`/bookings/${vetBooking.body.id}/status`)
      .set('Authorization', `Bearer ${vetToken}`)
      .send({ status: 'CONFIRMED' })
      .expect(200);

    // Owner cannot create medical record
    await request(app.getHttpServer())
      .post('/medical-records')
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({
        bookingId: vetBooking.body.id,
        examinationNotes: 'Self diagnosis',
        treatment: 'None',
      })
      .expect(403);

    // Service staff cannot create or read medical records
    await request(app.getHttpServer())
      .get(`/medical-records/pet/${owner1PetId}`)
      .set('Authorization', `Bearer ${staffToken}`)
      .expect(403);

    // Vet records examination notes, care advice & follow-up date (completes appointment atomically)
    const medRes = await request(app.getHttpServer())
      .post('/medical-records')
      .set('Authorization', `Bearer ${vetToken}`)
      .send({
        bookingId: vetBooking.body.id,
        examinationNotes: 'Clear lungs, mild nasal irritation (erythema).',
        treatment: 'Saline drops & rest',
        followUpAdvice: 'Keep warm and hydrate well.',
        followUpDate: futureDate(14),
        petHealthStatus: 'Healthy',
      })
      .expect(201);
    expect(medRes.body.id).toBeDefined();

    // Pet owner views saved medical record
    const ownerRecords = await request(app.getHttpServer())
      .get(`/medical-records/pet/${owner1PetId}`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .expect(200);
    expect(ownerRecords.body.length).toBeGreaterThanOrEqual(1);

    // Service staff receives grooming booking WITHOUT medicalNotes / symptomSummary exposure
    const groomBooking = await request(app.getHttpServer())
      .post('/bookings')
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({
        petId: owner1PetId,
        serviceId: groomingServiceId,
        bookingDate: targetDate,
        bookingTime: '10:00',
        symptomSummary: 'PRIVATE CLINICAL SYMPTOMS',
      })
      .expect(201);

    const staffBookings = await request(app.getHttpServer())
      .get('/bookings/provider')
      .set('Authorization', `Bearer ${staffToken}`)
      .expect(200);
    const foundGroom = staffBookings.body.find(
      (b: { id: number }) => b.id === groomBooking.body.id,
    );
    expect(foundGroom.symptomSummary).toBeNull();
    expect(foundGroom.pet.medicalNotes).toBeNull();

    // Service staff confirms and completes grooming booking
    await request(app.getHttpServer())
      .patch(`/bookings/${groomBooking.body.id}/status`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ status: 'CONFIRMED' })
      .expect(200);
    await request(app.getHttpServer())
      .patch(`/bookings/${groomBooking.body.id}/status`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ status: 'COMPLETED' })
      .expect(200);

    // Owner submits review for completed booking (and duplicate review is blocked)
    await request(app.getHttpServer())
      .post('/reviews')
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({
        bookingId: groomBooking.body.id,
        rating: 5,
        comment: 'Mini was gentle and Coco looks adorable!',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/reviews')
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({
        bookingId: groomBooking.body.id,
        rating: 4,
        comment: 'Duplicate review',
      })
      .expect(409);
  });

  it('Scenario 8 & 10: Owner cancellation releases slot, reschedule request works, and Admin views DB analytics', async () => {
    const targetDate = futureDate(3);

    const bCancel = await request(app.getHttpServer())
      .post('/bookings')
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({
        petId: owner1PetId,
        serviceId: vetServiceId,
        bookingDate: targetDate,
        bookingTime: '09:00',
      })
      .expect(201);

    // Owner cancels -> slot becomes available again for Owner 2
    await request(app.getHttpServer())
      .patch(`/bookings/${bCancel.body.id}/cancel`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({ reason: 'Schedule conflict' })
      .expect(200);

    const slotsAfterCancel = await request(app.getHttpServer())
      .get(`/availability/slots?serviceId=${vetServiceId}&date=${targetDate}`)
      .expect(200);
    expect(slotsAfterCancel.body).toContain('09:00');

    // Reschedule request flow
    const bResched = await request(app.getHttpServer())
      .post('/bookings')
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({
        petId: owner1PetId,
        serviceId: vetServiceId,
        bookingDate: targetDate,
        bookingTime: '11:00',
      })
      .expect(201);

    const reschedReq = await request(app.getHttpServer())
      .post(`/bookings/${bResched.body.id}/reschedule-request`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({
        requestedDate: targetDate,
        requestedTime: '15:00',
        reason: 'Prefer afternoon',
      })
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/bookings/reschedule-requests/${reschedReq.body.id}/review`)
      .set('Authorization', `Bearer ${vetToken}`)
      .send({ decision: 'APPROVE', note: 'Approved' })
      .expect(200);

    // Admin analytics computed from SQLite
    const analytics = await request(app.getHttpServer())
      .get('/dashboard/admin/analytics')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(analytics.body.summary.totalBookings).toBeGreaterThanOrEqual(5);
    expect(analytics.body.summary.totalRevenue).toBe(800);
    expect(analytics.body.summary.totalReviews).toBe(1);

    // Non-admin blocked from admin analytics
    await request(app.getHttpServer())
      .get('/dashboard/admin/analytics')
      .set('Authorization', `Bearer ${owner1Token}`)
      .expect(403);
  });
});
