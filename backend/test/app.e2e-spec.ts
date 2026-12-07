
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const session = require('express-session');
import { AppModule } from './../src/app.module';

describe('PawCareHub API (e2e)', () => {
  let app: INestApplication<App>;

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
  });

  it('GET / should return Hello World', async () => {
    await request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  it('should register a pet owner', async () => {
    const response = await request(app.getHttpServer())
      .post('/users/register')
      .send({
        email: 'owner@example.com',
        password: 'StrongPass1!',
        fullName: 'Test Owner',
        phone: '01712345678',
      })
      .expect(201);

    expect(response.body.user.email).toBe('owner@example.com');
    expect(response.body.user.role).toBe('PET_OWNER');
    expect(response.body.user).not.toHaveProperty('password');
  });

  it('should reject invalid registration data', async () => {
    await request(app.getHttpServer())
      .post('/users/register')
      .send({
        email: 'invalid-email',
        password: 'weak',
        fullName: '',
        phone: '12345',
      })
      .expect(400);
  });

  it('should preserve login session across requests', async () => {
    const agent = request.agent(app.getHttpServer());

    await agent.post('/users/register').send({
      email: 'session@example.com',
      password: 'StrongPass1!',
      fullName: 'Session Owner',
      phone: '01812345678',
    }).expect(201);

    await agent.post('/users/login').send({
      email: 'SESSION@example.com',
      password: 'StrongPass1!',
    }).expect(201);

    const response = await agent.get('/users/me').expect(200);

    expect(response.body.user.email).toBe('session@example.com');
    expect(response.body.user.role).toBe('PET_OWNER');
  });

  it('should reject access to /users/me without login', async () => {
    await request(app.getHttpServer())
      .get('/users/me')
      .expect(401);
  });

  it('should allow an authenticated pet owner to submit a provider application', async () => {
    const agent = request.agent(app.getHttpServer());

    await agent.post('/users/register').send({
      email: 'provider@example.com',
      password: 'StrongPass1!',
      fullName: 'Provider Applicant',
      phone: '01612345678',
    }).expect(201);

    await agent.post('/users/login').send({
      email: 'provider@example.com',
      password: 'StrongPass1!',
    }).expect(201);

    const response = await agent
      .post('/users/provider-application')
      .send({
        businessName: 'Happy Paws Grooming',
        serviceCategory: 'GROOMING',
        businessAddress: 'Dhanmondi, Dhaka, Bangladesh',
        businessDescription:
          'Professional grooming services for dogs and cats with experienced staff.',
      })
      .expect(201);

    expect(response.body.message).toBe(
      'Provider application submitted successfully',
    );
    expect(response.body.application.businessName).toBe(
      'Happy Paws Grooming',
    );
    expect(response.body.application.serviceCategory).toBe('GROOMING');
    expect(response.body.application.status).toBe('PENDING');
    expect(response.body.application.id).toBeDefined();

    const meResponse = await agent.get('/users/me').expect(200);

    expect(meResponse.body.user.providerApplicationStatus).toBe('PENDING');
    expect(meResponse.body.user.role).toBe('PET_OWNER');
  });

  it('should reject a duplicate pending provider application', async () => {
    const agent = request.agent(app.getHttpServer());

    await agent.post('/users/register').send({
      email: 'duplicate@example.com',
      password: 'StrongPass1!',
      fullName: 'Duplicate Applicant',
      phone: '01512345678',
    }).expect(201);

    await agent.post('/users/login').send({
      email: 'duplicate@example.com',
      password: 'StrongPass1!',
    }).expect(201);

    const application = {
      businessName: 'Duplicate Business',
      serviceCategory: 'BOARDING',
      businessAddress: 'Uttara, Dhaka, Bangladesh',
      businessDescription:
        'Safe and comfortable boarding services for household pets.',
    };

    await agent
      .post('/users/provider-application')
      .send(application)
      .expect(201);

    await agent
      .post('/users/provider-application')
      .send(application)
      .expect(409);
  });

  it('should reject provider application submission without login', async () => {
    await request(app.getHttpServer())
      .post('/users/provider-application')
      .send({
        businessName: 'Unauthorized Business',
        serviceCategory: 'GROOMING',
        businessAddress: 'Dhaka, Bangladesh',
        businessDescription:
          'This application should not be accepted without authentication.',
      })
      .expect(401);
  });

  it('should invalidate the session after logout', async () => {
    const agent = request.agent(app.getHttpServer());

    await agent.post('/users/register').send({
      email: 'logout@example.com',
      password: 'StrongPass1!',
      fullName: 'Logout Owner',
      phone: '01912345678',
    }).expect(201);

    await agent.post('/users/login').send({
      email: 'logout@example.com',
      password: 'StrongPass1!',
    }).expect(201);

    await agent.post('/users/logout').expect(201);

    await agent.get('/users/me').expect(401);
  });

  afterEach(async () => {
    await app.close();
  });
});
