
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import request from 'supertest';
import { App } from 'supertest/types';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const session = require('express-session');

import { AppModule } from './../src/app.module';
import {
  User,
  UserRole,
  ProviderApplicationStatus,
} from './../src/users/entities/user.entity';

describe('Bookings API (e2e)', () => {
  let app: INestApplication<App>;
  let ownerAgent: ReturnType<typeof request.agent>;
  let providerAgent: ReturnType<typeof request.agent>;
  let ownerId: number;
  let petId: number;
  let serviceId: number;

  const tomorrow = () => {
    const date = new Date();
    date.setDate(date.getDate() + 1);
    return date.toISOString().slice(0, 10);
  };

  const registerAndLogin = async (
    email: string,
    fullName: string,
    phone: string,
  ) => {
    const agent = request.agent(app.getHttpServer());

    await agent.post('/users/register').send({
      email,
      password: 'StrongPass1!',
      fullName,
      phone,
    }).expect(201);

    await agent.post('/users/login').send({
      email,
      password: 'StrongPass1!',
    }).expect(201);

    return agent;
  };

  const createApprovedProvider = async () => {
    const agent = await registerAndLogin(
      'provider@example.com',
      'Test Provider',
      '01612345678',
    );

    const userRepository = app.get<Repository<User>>(
      getRepositoryToken(User),
    );

    const provider = await userRepository.findOneBy({
      email: 'provider@example.com',
    });

    if (!provider) {
      throw new Error('Test provider was not created');
    }

    await userRepository.update(provider.id, {
      role: UserRole.SERVICE_PROVIDER,
      providerApplicationStatus: ProviderApplicationStatus.APPROVED,
    });

    return agent;
  };

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();

    app.use(
      session({
        name: 'pawcarehub.sid',
        secret: 'test-only-session-secret',
        resave: false,
        saveUninitialized: false,
        cookie: {
          httpOnly: true,
          secure: false,
          sameSite: 'lax',
        },
      }),
    );

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

    await app.init();

    ownerAgent = await registerAndLogin(
      'owner@example.com',
      'Test Owner',
      '01712345678',
    );

    const ownerResponse = await ownerAgent.get('/users/me').expect(200);
    ownerId = ownerResponse.body.user.id;

    const petResponse = await ownerAgent.post('/pets').send({
      name: 'Buddy',
      species: 'dog',
      breed: 'Labrador',
      gender: 'MALE',
    }).expect(201);

    petId = petResponse.body.id;

    providerAgent = await createApprovedProvider();

    const serviceResponse = await providerAgent.post('/services').send({
      name: 'Pet Grooming',
      category: 'GROOMING',
      description: 'Professional pet grooming service',
      price: 1200,
      durationMinutes: 60,
    }).expect(201);

    serviceId = serviceResponse.body.id;

    // Configure provider availability for tomorrow's day of week
    const tomorrowDate = new Date(`${tomorrow()}T00:00:00`);
    await providerAgent.post('/availability/schedule').send({
      dayOfWeek: tomorrowDate.getDay(),
      startTime: '09:00',
      endTime: '18:00',
      isAvailable: true,
    }).expect(201);
  });

  afterEach(async () => {
    await app.close();
  });

  it('should reject booking access without authentication', async () => {
    await request(app.getHttpServer())
      .get('/bookings/my')
      .expect(401);
  });

  it('should allow an owner to create a booking for their own pet', async () => {
    const response = await ownerAgent.post('/bookings').send({
      petId,
      serviceId,
      bookingDate: tomorrow(),
      bookingTime: '10:00',
      notes: 'Please handle my pet gently',
    }).expect(201);

    expect(response.body.id).toBeDefined();
    expect(response.body.ownerId).toBe(ownerId);
    expect(response.body.petId).toBe(petId);
    expect(response.body.serviceId).toBe(serviceId);
    expect(response.body.status).toBe('PENDING');
  });

  it('should reject booking another owner pet', async () => {
    const anotherOwner = await registerAndLogin(
      'another-owner@example.com',
      'Another Owner',
      '01812345678',
    );

    const anotherPetResponse = await anotherOwner.post('/pets').send({
      name: 'Milo',
      species: 'cat',
      gender: 'MALE',
    }).expect(201);

    await ownerAgent.post('/bookings').send({
      petId: anotherPetResponse.body.id,
      serviceId,
      bookingDate: tomorrow(),
      bookingTime: '10:00',
    }).expect(404);
  });

  it('should reject overlapping bookings for the same provider', async () => {
    await ownerAgent.post('/bookings').send({
      petId,
      serviceId,
      bookingDate: tomorrow(),
      bookingTime: '10:00',
    }).expect(201);

    await ownerAgent.post('/bookings').send({
      petId,
      serviceId,
      bookingDate: tomorrow(),
      bookingTime: '10:30',
    }).expect(409);
  });

  it('should allow the provider to view and confirm their booking', async () => {
    const bookingResponse = await ownerAgent.post('/bookings').send({
      petId,
      serviceId,
      bookingDate: tomorrow(),
      bookingTime: '10:00',
    }).expect(201);

    const bookingId = bookingResponse.body.id;

    const providerBookings = await providerAgent
      .get('/bookings/provider')
      .expect(200);

    expect(providerBookings.body).toHaveLength(1);
    expect(providerBookings.body[0].id).toBe(bookingId);

    const updateResponse = await providerAgent
      .patch(`/bookings/${bookingId}/status`)
      .send({ status: 'CONFIRMED' })
      .expect(200);

    expect(updateResponse.body.status).toBe('CONFIRMED');
  });

  it('should show the owner their own bookings', async () => {
    await ownerAgent.post('/bookings').send({
      petId,
      serviceId,
      bookingDate: tomorrow(),
      bookingTime: '10:00',
    }).expect(201);

    const response = await ownerAgent.get('/bookings/my').expect(200);

    expect(response.body).toHaveLength(1);
    expect(response.body[0].petId).toBe(petId);
  });

  it('should reject invalid booking status values', async () => {
    const bookingResponse = await ownerAgent.post('/bookings').send({
      petId,
      serviceId,
      bookingDate: tomorrow(),
      bookingTime: '10:00',
    }).expect(201);

    await providerAgent
      .patch(`/bookings/${bookingResponse.body.id}/status`)
      .send({ status: 'INVALID_STATUS' })
      .expect(400);
  });
});
