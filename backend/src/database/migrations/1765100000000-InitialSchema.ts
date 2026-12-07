import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Initial and upgrade-safe SQLite schema migration for PawCare Hub.
 * Creates all tables, foreign keys, and indexes if they do not exist,
 * and safely adds new columns if upgrading an existing pawcarehub.sqlite file.
 */
export class InitialSchema1765100000000 implements MigrationInterface {
  name = 'InitialSchema1765100000000';

  private async ensureColumn(
    queryRunner: QueryRunner,
    table: string,
    column: string,
    definition: string,
  ): Promise<void> {
    const columns: Array<{ name: string }> = await queryRunner.query(
      `PRAGMA table_info("${table}")`,
    );
    const exists = columns.some((c) => c.name === column);
    if (!exists) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ADD COLUMN "${column}" ${definition}`,
      );
    }
  }

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`PRAGMA foreign_keys = ON`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "departments" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "name" varchar(120) NOT NULL,
        "slug" text NOT NULL,
        "description" text,
        "isActive" boolean NOT NULL DEFAULT (1),
        "createdAt" datetime NOT NULL DEFAULT (datetime('now')),
        "updatedAt" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "UQ_departments_name" UNIQUE ("name"),
        CONSTRAINT "UQ_departments_slug" UNIQUE ("slug")
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_departments_slug" ON "departments" ("slug")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "service_categories" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "name" varchar(100) NOT NULL,
        "code" varchar(50) NOT NULL,
        "description" text,
        "departmentId" integer NOT NULL,
        "isActive" boolean NOT NULL DEFAULT (1),
        "createdAt" datetime NOT NULL DEFAULT (datetime('now')),
        "updatedAt" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "UQ_service_categories_code" UNIQUE ("code"),
        CONSTRAINT "FK_service_categories_department" FOREIGN KEY ("departmentId") REFERENCES "departments" ("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_service_categories_departmentId" ON "service_categories" ("departmentId")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "users" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "email" varchar NOT NULL,
        "password" varchar NOT NULL,
        "fullName" varchar NOT NULL,
        "phone" varchar NOT NULL,
        "role" varchar NOT NULL DEFAULT ('PET_OWNER'),
        "providerApplicationStatus" varchar NOT NULL DEFAULT ('NOT_APPLIED'),
        "accountStatus" text NOT NULL DEFAULT ('ACTIVE'),
        "isActive" boolean NOT NULL DEFAULT (1),
        "address" text,
        "bio" text,
        "specialty" text,
        "createdAt" datetime NOT NULL DEFAULT (datetime('now')),
        "updatedAt" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "UQ_users_email" UNIQUE ("email")
      )
    `);

    // Upgrade columns if users table already existed
    await this.ensureColumn(
      queryRunner,
      'users',
      'accountStatus',
      `text NOT NULL DEFAULT ('ACTIVE')`,
    );
    await this.ensureColumn(queryRunner, 'users', 'address', `text`);
    await this.ensureColumn(queryRunner, 'users', 'bio', `text`);
    await this.ensureColumn(queryRunner, 'users', 'specialty', `text`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "staff_profiles" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "userId" integer NOT NULL,
        "departmentId" integer,
        "title" text,
        "specialty" text,
        "licenseNumber" text,
        "experienceYears" integer,
        "clinicAddress" text,
        "bio" text,
        "isAvailable" boolean NOT NULL DEFAULT (1),
        "createdAt" datetime NOT NULL DEFAULT (datetime('now')),
        "updatedAt" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "UQ_staff_profiles_userId" UNIQUE ("userId"),
        CONSTRAINT "FK_staff_profiles_user" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE,
        CONSTRAINT "FK_staff_profiles_department" FOREIGN KEY ("departmentId") REFERENCES "departments" ("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_staff_profiles_departmentId" ON "staff_profiles" ("departmentId")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "provider_applications" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "userId" integer NOT NULL,
        "businessName" varchar(150) NOT NULL,
        "serviceCategory" varchar NOT NULL,
        "businessAddress" text NOT NULL,
        "businessDescription" text NOT NULL,
        "status" varchar NOT NULL DEFAULT ('PENDING'),
        "reviewedBy" integer,
        "reviewedAt" datetime,
        "createdAt" datetime NOT NULL DEFAULT (datetime('now')),
        "updatedAt" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "FK_provider_applications_user" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_provider_applications_userId" ON "provider_applications" ("userId")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_provider_applications_status" ON "provider_applications" ("status")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "pets" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "name" varchar NOT NULL,
        "species" varchar NOT NULL,
        "breed" text,
        "age" real,
        "dateOfBirth" date,
        "gender" varchar NOT NULL DEFAULT ('UNKNOWN'),
        "weight" real,
        "weightUnit" text NOT NULL DEFAULT ('kg'),
        "photoUrl" text,
        "healthStatus" text NOT NULL DEFAULT ('Healthy'),
        "medicalNotes" text,
        "ownerId" integer NOT NULL,
        "createdAt" datetime NOT NULL DEFAULT (datetime('now')),
        "updatedAt" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "FK_pets_owner" FOREIGN KEY ("ownerId") REFERENCES "users" ("id") ON DELETE CASCADE
      )
    `);
    await this.ensureColumn(queryRunner, 'pets', 'age', `real`);
    await this.ensureColumn(queryRunner, 'pets', 'photoUrl', `text`);
    await this.ensureColumn(
      queryRunner,
      'pets',
      'healthStatus',
      `text NOT NULL DEFAULT ('Healthy')`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_pets_ownerId" ON "pets" ("ownerId")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "services" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "name" varchar(100) NOT NULL,
        "category" varchar NOT NULL,
        "description" text NOT NULL,
        "price" real NOT NULL,
        "advanceAmount" real NOT NULL DEFAULT (0),
        "durationMinutes" integer NOT NULL,
        "isActive" boolean NOT NULL DEFAULT (1),
        "providerId" integer NOT NULL,
        "departmentId" integer,
        "serviceCategoryId" integer,
        "createdAt" datetime NOT NULL DEFAULT (datetime('now')),
        "updatedAt" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "FK_services_provider" FOREIGN KEY ("providerId") REFERENCES "users" ("id") ON DELETE CASCADE,
        CONSTRAINT "FK_services_department" FOREIGN KEY ("departmentId") REFERENCES "departments" ("id") ON DELETE SET NULL,
        CONSTRAINT "FK_services_serviceCategory" FOREIGN KEY ("serviceCategoryId") REFERENCES "service_categories" ("id") ON DELETE SET NULL
      )
    `);
    await this.ensureColumn(
      queryRunner,
      'services',
      'advanceAmount',
      `real NOT NULL DEFAULT (0)`,
    );
    await this.ensureColumn(queryRunner, 'services', 'departmentId', `integer`);
    await this.ensureColumn(
      queryRunner,
      'services',
      'serviceCategoryId',
      `integer`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_services_providerId" ON "services" ("providerId")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_services_category" ON "services" ("category")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_services_departmentId" ON "services" ("departmentId")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "provider_availabilities" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "providerId" integer NOT NULL,
        "dayOfWeek" integer NOT NULL,
        "startTime" text NOT NULL,
        "endTime" text NOT NULL,
        "isAvailable" boolean NOT NULL DEFAULT (1),
        "createdAt" datetime NOT NULL DEFAULT (datetime('now')),
        "updatedAt" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "FK_provider_availabilities_provider" FOREIGN KEY ("providerId") REFERENCES "users" ("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_provider_availabilities_provider_day" ON "provider_availabilities" ("providerId", "dayOfWeek")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "availability_exceptions" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "providerId" integer NOT NULL,
        "exceptionDate" date NOT NULL,
        "isUnavailable" boolean NOT NULL DEFAULT (1),
        "startTime" text,
        "endTime" text,
        "reason" text,
        "createdAt" datetime NOT NULL DEFAULT (datetime('now')),
        "updatedAt" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "FK_availability_exceptions_provider" FOREIGN KEY ("providerId") REFERENCES "users" ("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_availability_exceptions_provider_date" ON "availability_exceptions" ("providerId", "exceptionDate")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "time_slots" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "providerId" integer NOT NULL,
        "departmentId" integer,
        "serviceId" integer,
        "slotDate" date NOT NULL,
        "startTime" text NOT NULL,
        "endTime" text NOT NULL,
        "status" text NOT NULL DEFAULT ('AVAILABLE'),
        "createdAt" datetime NOT NULL DEFAULT (datetime('now')),
        "updatedAt" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "FK_time_slots_provider" FOREIGN KEY ("providerId") REFERENCES "users" ("id") ON DELETE CASCADE,
        CONSTRAINT "FK_time_slots_department" FOREIGN KEY ("departmentId") REFERENCES "departments" ("id") ON DELETE SET NULL,
        CONSTRAINT "FK_time_slots_service" FOREIGN KEY ("serviceId") REFERENCES "services" ("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_time_slots_provider_date_start" ON "time_slots" ("providerId", "slotDate", "startTime")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_time_slots_service_date" ON "time_slots" ("serviceId", "slotDate")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_time_slots_status" ON "time_slots" ("status")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "bookings" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "bookingRef" text,
        "ownerId" integer NOT NULL,
        "providerId" integer NOT NULL,
        "petId" integer NOT NULL,
        "serviceId" integer NOT NULL,
        "departmentId" integer,
        "timeSlotId" integer,
        "bookingDate" date NOT NULL,
        "bookingTime" text NOT NULL,
        "status" varchar NOT NULL DEFAULT ('PENDING'),
        "paymentStatus" text NOT NULL DEFAULT ('UNPAID'),
        "totalAmount" real NOT NULL DEFAULT (0),
        "advanceAmount" real NOT NULL DEFAULT (0),
        "notes" text,
        "symptomSummary" text,
        "cancelledBy" integer,
        "cancelledAt" datetime,
        "cancellationRequestStatus" varchar NOT NULL DEFAULT ('NONE'),
        "cancellationReason" text,
        "cancellationAdminNote" text,
        "cancellationReviewedBy" integer,
        "cancellationRequestedAt" datetime,
        "cancellationReviewedAt" datetime,
        "refundStatus" varchar NOT NULL DEFAULT ('NONE'),
        "refundReason" text,
        "refundAdminNote" text,
        "refundTransactionReference" text,
        "refundReviewedBy" integer,
        "refundRequestedAt" datetime,
        "refundReviewedAt" datetime,
        "refundProcessedAt" datetime,
        "rebookedFromBookingId" integer,
        "createdAt" datetime NOT NULL DEFAULT (datetime('now')),
        "updatedAt" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "FK_bookings_owner" FOREIGN KEY ("ownerId") REFERENCES "users" ("id") ON DELETE CASCADE,
        CONSTRAINT "FK_bookings_provider" FOREIGN KEY ("providerId") REFERENCES "users" ("id") ON DELETE CASCADE,
        CONSTRAINT "FK_bookings_pet" FOREIGN KEY ("petId") REFERENCES "pets" ("id") ON DELETE CASCADE,
        CONSTRAINT "FK_bookings_service" FOREIGN KEY ("serviceId") REFERENCES "services" ("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_bookings_department" FOREIGN KEY ("departmentId") REFERENCES "departments" ("id") ON DELETE SET NULL,
        CONSTRAINT "FK_bookings_timeSlot" FOREIGN KEY ("timeSlotId") REFERENCES "time_slots" ("id") ON DELETE SET NULL
      )
    `);
    await this.ensureColumn(queryRunner, 'bookings', 'bookingRef', `text`);
    await this.ensureColumn(queryRunner, 'bookings', 'departmentId', `integer`);
    await this.ensureColumn(queryRunner, 'bookings', 'timeSlotId', `integer`);
    await this.ensureColumn(
      queryRunner,
      'bookings',
      'paymentStatus',
      `text NOT NULL DEFAULT ('UNPAID')`,
    );
    await this.ensureColumn(
      queryRunner,
      'bookings',
      'totalAmount',
      `real NOT NULL DEFAULT (0)`,
    );
    await this.ensureColumn(
      queryRunner,
      'bookings',
      'advanceAmount',
      `real NOT NULL DEFAULT (0)`,
    );
    await this.ensureColumn(queryRunner, 'bookings', 'symptomSummary', `text`);
    await this.ensureColumn(queryRunner, 'bookings', 'cancelledBy', `integer`);
    await this.ensureColumn(queryRunner, 'bookings', 'cancelledAt', `datetime`);

    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_bookings_ownerId" ON "bookings" ("ownerId")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_bookings_providerId" ON "bookings" ("providerId")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_bookings_serviceId" ON "bookings" ("serviceId")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_bookings_petId" ON "bookings" ("petId")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_bookings_timeSlotId" ON "bookings" ("timeSlotId")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_bookings_bookingRef" ON "bookings" ("bookingRef")`,
    );
    // Partial unique index preventing two active (PENDING/CONFIRMED) bookings on the same slot
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_bookings_active_slot" ON "bookings" ("providerId", "bookingDate", "bookingTime") WHERE "status" IN ('PENDING', 'CONFIRMED')`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "reschedule_requests" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "bookingId" integer NOT NULL,
        "requestedById" integer NOT NULL,
        "newTimeSlotId" integer,
        "requestedDate" date NOT NULL,
        "requestedTime" text NOT NULL,
        "reason" text,
        "status" text NOT NULL DEFAULT ('PENDING'),
        "reviewedById" integer,
        "reviewNote" text,
        "reviewedAt" datetime,
        "createdAt" datetime NOT NULL DEFAULT (datetime('now')),
        "updatedAt" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "FK_reschedule_requests_booking" FOREIGN KEY ("bookingId") REFERENCES "bookings" ("id") ON DELETE CASCADE,
        CONSTRAINT "FK_reschedule_requests_user" FOREIGN KEY ("requestedById") REFERENCES "users" ("id") ON DELETE CASCADE,
        CONSTRAINT "FK_reschedule_requests_slot" FOREIGN KEY ("newTimeSlotId") REFERENCES "time_slots" ("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_reschedule_requests_bookingId" ON "reschedule_requests" ("bookingId")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_reschedule_requests_status" ON "reschedule_requests" ("status")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "payments" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "bookingId" integer NOT NULL,
        "ownerId" integer NOT NULL,
        "amountMinor" integer NOT NULL,
        "amount" real NOT NULL DEFAULT (0),
        "advanceAmount" real NOT NULL DEFAULT (0),
        "currency" varchar(3) NOT NULL,
        "status" text NOT NULL DEFAULT ('PENDING_GATEWAY'),
        "provider" text NOT NULL DEFAULT ('SANDBOX'),
        "mode" text NOT NULL DEFAULT ('SIMULATED'),
        "method" text NOT NULL DEFAULT ('Sandbox Card'),
        "transactionReference" text,
        "receiptNumber" text,
        "gatewaySignature" text,
        "gatewayVerified" boolean NOT NULL DEFAULT (0),
        "paymentIntentId" text,
        "checkoutSessionId" text,
        "failureReason" text,
        "paidAt" datetime,
        "refundedAt" datetime,
        "createdAt" datetime NOT NULL DEFAULT (datetime('now')),
        "updatedAt" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "FK_payments_booking" FOREIGN KEY ("bookingId") REFERENCES "bookings" ("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_payments_owner" FOREIGN KEY ("ownerId") REFERENCES "users" ("id") ON DELETE RESTRICT
      )
    `);
    await this.ensureColumn(
      queryRunner,
      'payments',
      'amount',
      `real NOT NULL DEFAULT (0)`,
    );
    await this.ensureColumn(
      queryRunner,
      'payments',
      'advanceAmount',
      `real NOT NULL DEFAULT (0)`,
    );
    await this.ensureColumn(
      queryRunner,
      'payments',
      'method',
      `text NOT NULL DEFAULT ('Sandbox Card')`,
    );
    await this.ensureColumn(
      queryRunner,
      'payments',
      'transactionReference',
      `text`,
    );
    await this.ensureColumn(queryRunner, 'payments', 'receiptNumber', `text`);
    await this.ensureColumn(
      queryRunner,
      'payments',
      'gatewaySignature',
      `text`,
    );
    await this.ensureColumn(
      queryRunner,
      'payments',
      'gatewayVerified',
      `boolean NOT NULL DEFAULT (0)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_payments_bookingId" ON "payments" ("bookingId")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_payments_ownerId" ON "payments" ("ownerId")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_payments_status" ON "payments" ("status")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_payments_transactionReference" ON "payments" ("transactionReference")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "medical_records" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "petId" integer NOT NULL,
        "bookingId" integer NOT NULL,
        "veterinarianId" integer NOT NULL,
        "diagnosis" text NOT NULL,
        "treatment" text NOT NULL,
        "examinationNotes" text,
        "prescription" text,
        "followUpAdvice" text,
        "followUpDate" date,
        "petHealthStatus" text,
        "simplifiedSummary" text,
        "examinationDate" date NOT NULL,
        "createdAt" datetime NOT NULL DEFAULT (datetime('now')),
        "updatedAt" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "FK_medical_records_pet" FOREIGN KEY ("petId") REFERENCES "pets" ("id") ON DELETE CASCADE,
        CONSTRAINT "FK_medical_records_booking" FOREIGN KEY ("bookingId") REFERENCES "bookings" ("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_medical_records_vet" FOREIGN KEY ("veterinarianId") REFERENCES "users" ("id") ON DELETE RESTRICT
      )
    `);
    await this.ensureColumn(
      queryRunner,
      'medical_records',
      'examinationNotes',
      `text`,
    );
    await this.ensureColumn(
      queryRunner,
      'medical_records',
      'followUpDate',
      `date`,
    );
    await this.ensureColumn(
      queryRunner,
      'medical_records',
      'petHealthStatus',
      `text`,
    );
    await this.ensureColumn(
      queryRunner,
      'medical_records',
      'simplifiedSummary',
      `text`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_medical_records_petId" ON "medical_records" ("petId")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_medical_records_bookingId" ON "medical_records" ("bookingId")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_medical_records_veterinarianId" ON "medical_records" ("veterinarianId")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "notifications" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "userId" integer NOT NULL,
        "type" text NOT NULL,
        "title" text NOT NULL,
        "message" text NOT NULL,
        "isRead" boolean NOT NULL DEFAULT (0),
        "bookingId" integer,
        "createdAt" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "FK_notifications_user" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_notifications_user_createdAt" ON "notifications" ("userId", "createdAt")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_notifications_user_isRead" ON "notifications" ("userId", "isRead")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "reviews" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "bookingId" integer NOT NULL,
        "ownerId" integer NOT NULL,
        "providerId" integer NOT NULL,
        "serviceId" integer NOT NULL,
        "rating" integer NOT NULL,
        "comment" text NOT NULL,
        "createdAt" datetime NOT NULL DEFAULT (datetime('now')),
        "updatedAt" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "FK_reviews_booking" FOREIGN KEY ("bookingId") REFERENCES "bookings" ("id") ON DELETE CASCADE,
        CONSTRAINT "FK_reviews_owner" FOREIGN KEY ("ownerId") REFERENCES "users" ("id") ON DELETE CASCADE,
        CONSTRAINT "FK_reviews_provider" FOREIGN KEY ("providerId") REFERENCES "users" ("id") ON DELETE CASCADE,
        CONSTRAINT "FK_reviews_service" FOREIGN KEY ("serviceId") REFERENCES "services" ("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_reviews_bookingId" ON "reviews" ("bookingId")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_reviews_providerId" ON "reviews" ("providerId")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_reviews_serviceId" ON "reviews" ("serviceId")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "reviews"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "notifications"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "medical_records"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "payments"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "reschedule_requests"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "bookings"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "time_slots"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "availability_exceptions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "provider_availabilities"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "services"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "pets"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "provider_applications"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "staff_profiles"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "users"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "service_categories"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "departments"`);
  }
}
