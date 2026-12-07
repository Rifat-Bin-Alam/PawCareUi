# PawCare Hub — Implementation Plan

## Prioritization Strategy
Mandatory practicum requirements (SRS Section 3 & Master Completion Prompt) are prioritized first, followed by enhanced polish (offline AI Pet Care Hub, printable receipts, optional SMTP email transport).

---

## Phase 1: Environment, Dependencies & Database Foundation
1. Install npm dependencies in `backend/` (`@nestjs/jwt`, `passport-jwt` or `jsonwebtoken` via `@nestjs/jwt`, `multer`, `@types/multer`, `nodemailer`, `@types/nodemailer`, `dotenv`) and `frontend/`.
2. Create `.env.example` (root, `backend/.env.example`, `frontend/.env.example`) and local development `.env` files (gitignored).
3. Clean up zero-byte stray files (`backend/backend/...`, `process-refund.dto.ts`) and verify `backend` & `frontend` compile cleanly.
4. Configure SQLite in `backend/src/database/`:
   - Enable `PRAGMA foreign_keys = ON` on connection.
   - Set up TypeORM `DataSource` (`data-source.ts`) and TypeORM migrations directory (`src/database/migrations/`).
   - Keep `synchronize: false` in production and test migrations cleanly (with `migrationsRun` / CLI migration scripts).

## Phase 2: Database Entities & Schema Completion
Update/add TypeORM entities with proper FKs, indexes, unique constraints, and timestamps:
1. **`Department`** (`departments`): `id`, `name`, `slug` (`VETERINARY`, `GROOMING_AND_BOARDING`), `description`, `isActive`.
2. **`ServiceCategoryEntity`** (`service_categories`): `id`, `name`, `code` (`VETERINARY`, `GROOMING`, `BOARDING`, `WELLNESS`), `departmentId`, `description`, `isActive`.
3. **`StaffProfile`** (`staff_profiles`): `id`, `userId` (unique FK), `departmentId`, `specialty`, `bio`, `licenseNumber`, `experienceYears`, `clinicAddress`, `isAvailable`.
4. **`User` (`users`)**: Add `UserRole.SERVICE_STAFF` (keeping `SERVICE_PROVIDER` compatibility), `status` (`ACTIVE`, `SUSPENDED`, `DEACTIVATED`), `address`, `bio`, `specialty`.
5. **`Pet` (`pets`)**: Add `age` (optional numeric/derived), `photoUrl`, `healthStatus` (`Healthy`, `Under Treatment`, `Needs Attention`, `Critical`).
6. **`Service` (`services`)**: Add `departmentId`, `serviceCategoryId`, `advancePaymentRequired` / `advanceAmount` (optional or configurable).
7. **`TimeSlot` (`time_slots`)**: `id`, `providerId`, `serviceId` (optional/null for provider-level), `departmentId`, `slotDate`, `startTime`, `endTime`, `status` (`AVAILABLE`, `RESERVED`, `COMPLETED`, `UNAVAILABLE`), unique index on `(providerId, slotDate, startTime)`.
8. **`Booking` (`bookings`)**: Add `bookingRef` (unique), `timeSlotId` (FK to `TimeSlot`), `departmentId`, `totalAmount`, `advanceAmount`, `paymentStatus` (`UNPAID`, `PENDING_GATEWAY`, `PAID`, `FAILED`), `symptomSummary`, `cancelledBy`, `cancelledAt`. Enforce unique active reservation at DB level + transactional re-check.
9. **`RescheduleRequest` (`reschedule_requests`)**: `id`, `bookingId`, `requestedById`, `newTimeSlotId` (nullable), `requestedDate`, `requestedTime`, `reason`, `status` (`PENDING`, `APPROVED`, `REJECTED`), `reviewedById`, `reviewNote`, `reviewedAt`.
10. **`Payment` (`payments`)**: Support `UNPAID`, `PENDING_GATEWAY`, `PAID`, `FAILED`, `REFUNDED`, `transactionReference` (unique), `gatewayToken`/`verificationDigest`, `method`, `amount`, `advanceAmount`, `receiptNumber`, `paidAt`.
11. **`MedicalRecord` (`medical_records`)**: Add `examinationNotes`, `careAdvice`, `followUpDate`, `petHealthStatus`, `simplifiedSummary` (retaining `diagnosis`, `treatment`, `prescription`, `followUpAdvice` compatibility).
12. **`Review` (`reviews`)**: `id`, `bookingId` (unique FK), `ownerId`, `providerId`, `serviceId`, `rating` (1–5), `comment`, `createdAt`.
13. Generate and run initial TypeORM migration (`InitialSchema`), plus create idempotent `src/database/seed.ts` (`npm run seed`) with the 4 required demo accounts (`labonno@gmail.com`, `masum@gmail.com`, `mini@gmail.com`, `rifat@gmail.com`, password `Pawcare123!`).

## Phase 3: Backend Modules, Auth, Security & Business Workflows
1. **`AuthModule`**:
   - JWT issuance (`POST /auth/login`, `POST /auth/register`, `GET /auth/me`, `POST /auth/logout`, `PATCH /auth/profile`), plus `/users/login`, `/users/register`, `/users/me`, `/users/logout` aliases so existing callers/tests work seamlessly.
   - Update `AuthGuard` & `RolesGuard` to validate Bearer JWT (with expiry/invalid token errors and active/suspended user checks) and support `SERVICE_STAFF` + `SERVICE_PROVIDER`.
   - Block public registration of `ADMIN`, `VETERINARIAN`, `SERVICE_STAFF`.
2. **`DepartmentsModule` & `ServicesModule`**:
   - Public `GET /departments`, `GET /service-categories`, `GET /services`, `GET /services/:id` (with provider & department info).
   - Admin CRUD for departments & categories.
   - `SERVICE_STAFF`/`SERVICE_PROVIDER` and `ADMIN` service CRUD (veterinary services managed by vet/admin; grooming & boarding services managed by service staff/admin).
3. **`PetsModule`**:
   - Ownership-checked CRUD + `POST /pets/:id/photo` image upload (JPEG/PNG/WEBP <= 5MB) + `GET /pets/:id/details` returning pet profile, booking history, and veterinary visit records (only for owning pet owner or assigned vet).
4. **`AvailabilityModule` (`TimeSlot` + Weekly Schedule)**:
   - Staff/Vet can publish explicit `TimeSlot` entries (`POST /availability/slots`, bulk generate from schedule, toggle `UNAVAILABLE`, delete unreserved slots) in addition to weekly schedule/exceptions.
   - Public/Owner `GET /availability/slots?serviceId=&date=` returns only future, `AVAILABLE`, unreserved slots.
5. **`BookingsModule`**:
   - Atomic transactional booking creation locking/reserving the `TimeSlot` (`AVAILABLE -> RESERVED`), rechecking conflicts, assigning `bookingRef`, and creating initial `UNPAID` payment summary.
   - Owner cancellation (`PATCH /bookings/:id/cancel`) for eligible `PENDING`/`CONFIRMED` bookings before service start, releasing `TimeSlot` back to `AVAILABLE` and notifying provider.
   - Owner reschedule request (`POST /bookings/:id/reschedule-request`) and Vet/Staff review (`PATCH /bookings/reschedule-requests/:reqId/review`) that validates new slot availability and swaps slots atomically inside a transaction.
   - **Privacy enforcement**: Strip `pet.medicalNotes` from `SERVICE_STAFF` / `SERVICE_PROVIDER` booking queries!
6. **`PaymentsModule`**:
   - Initiate sandbox checkout (`POST /payments`, transitions to `PENDING_GATEWAY`, generates `transactionReference`).
   - Server-verified sandbox gateway callback (`POST /payments/:id/verify` and `PATCH /payments/:id/simulate`) using server-side verification secret/token, idempotency check (prevent duplicate confirmations), updating `Payment.status = PAID` and `Booking.paymentStatus = PAID` atomically in a transaction.
   - Failed payment leaves `Booking.paymentStatus = FAILED` (never `PAID`).
   - Receipt endpoint (`GET /payments/:id/receipt`) + Admin payment monitoring (`GET /payments/admin/all`).
7. **`MedicalRecordsModule`**:
   - Vet can view assigned pet profile + chronological prior visit records (`GET /medical-records/pet/:petId` restricted to owning `PET_OWNER` or assigned `VETERINARIAN` — never `SERVICE_STAFF`).
   - Vet saves exam notes, care advice, follow-up date, and updates pet health status + marks booking & time slot `COMPLETED` in one transaction (`POST /medical-records`).
8. **`ReviewsModule`**:
   - `POST /reviews` (owning `PET_OWNER`, `COMPLETED` booking only, 1–5 rating, unique per booking), `GET /reviews/my`, `GET /reviews/service/:serviceId`, `GET /reviews/admin/all`.
9. **`NotificationsModule`**:
   - In-app notifications for booking created, confirmed, declined, cancelled, reschedule updates, payment success/failure, appointment completion, and upcoming appointment reminders (evaluated on login/dashboard load).
   - Optional Nodemailer email dispatch if `SMTP_HOST` is configured.
10. **`Admin / DashboardModule` & `FaqModule`**:
    - Real SQLite aggregations for all summary cards, revenue trends, booking trends, bookings by department/status, and popular services.
    - User & staff management (list users, activate/suspend/deactivate, create vet/service staff accounts, edit staff profiles).
    - `GET /faq` organized by the 5 required topics.

## Phase 4: Frontend Integration (Assist Design System + Full Backend API)
1. Set up clean shared API client (`frontend/src/lib/api.ts`) using `NEXT_PUBLIC_API_URL` and JWT Bearer token handling (with automatic 401 redirect/logout).
2. Refactor `frontend/src/context/PawCareContext.tsx` to remove `localStorage` dummy mutations and `switchRole` bypass, backing auth and shared state (user, unread notifications, lookups) with real backend API calls.
3. Integrate the `Assist/pawcare-hub-frontend/` design language & reusable components (`AppShell`, `StatCard`, `StatusBadge`, `Modal`, `DataTable`, `StarRating`, `EmptyState`, `FormInput`, `SiteFooter` with **Farhana Karim Labonno** attribution) into `frontend/src/components/`.
4. Connect all **Public pages** (`/`, `/services`, `/faq`, `/about`, `/login`, `/register`) with the Assist Bento aesthetic, live backend services/FAQs, and dev demo quick-fill login cards.
5. Connect all **Role Dashboards & Portals** using `AppShell` + real backend endpoints + loading/empty/error states:
   - **Pet Owner**: `/dashboard`, `/pets` (with photo upload & unified pet details modal/page), `/services` & `/bookings/new` (guided booking + slot picker + sandbox checkout + printable receipt), `/bookings` (status tabs, cancel, reschedule request, pay now, receipt, review), `/vet-records`, `/reviews`, `/notifications`, `/ai`, `/profile`.
   - **Veterinarian**: `/vet-dashboard`, `/vet-appointments` (accept/decline, reschedule requests, complete & record notes), `/patient-records` (pet profile, chronological history, clinical form + plain-English helper), `/vet-availability` (weekly schedule, exceptions, time slots), `/profile`.
   - **Service Staff**: `/provider-dashboard`, `/provider-services` (create/edit/toggle grooming & boarding services), `/provider-bookings` (filter by date/status, confirm/cancel/complete, reschedule requests, NO medical notes), `/provider-availability` (schedule, exceptions, time slots), `/profile`.
   - **Administrator**: `/admin-dashboard` (real DB analytics & charts), `/admin-users` (activate/suspend/deactivate, create staff/vet), `/admin-approvals` (departments, categories, provider applications), `/admin-bookings` (all bookings, cancellations, refunds), `/admin-payments`, `/admin-reviews`, `/admin-analytics`, `/profile`.

## Phase 5: Verification, Testing & Documentation
1. Write/update backend unit tests and comprehensive E2E tests covering all 10 acceptance scenarios (double booking race/conflict, payment verification & failure, medical record privacy, service staff privacy isolation, cancellation & slot release, reschedule, reviews, notifications, admin analytics).
2. Run `npm run build`, `npm test`, and `npm run test:e2e` in `backend/`, and `npm run build` / `npm run lint` in `frontend/`.
3. Start both backend and frontend servers, seed demo data, and verify live API & UI flows in a real browser / HTTP verification.
4. Update root `README.md` and `.env.example` with accurate setup, migration, seed, startup, test, and demo credential instructions.
