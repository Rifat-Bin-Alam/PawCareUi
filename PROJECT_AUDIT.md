# PawCare Hub — Complete Project Audit

**Audit Date:** 2026-12-07  
**Workspace:** `F:\IUBAT\Practicum\PawCareHub-main`  
**Authoritative Stack:** NestJS (TypeScript) + SQLite (TypeORM) + Next.js 16 (React 19, Tailwind CSS v4) + JWT & RBAC

---

## 1. Executive Summary

The workspace contains three main directories:
1. `backend/` — Partial NestJS REST API with TypeORM + `better-sqlite3`. Several core modules exist, but it uses `express-session` instead of JWT, relies on `synchronize: true` without TypeORM migrations, and lacks Reviews, Departments, StaffProfiles, ServiceCategories, RescheduleRequests, Admin Analytics/User Management, Pet Photo Uploads, FAQ endpoint, and Demo Seeding.
2. `frontend/` — Next.js 16 App Router application where a partial migration from a prototype was started. Only `/login`, `/register`, `/services`, `/pets`, `/bookings`, `/bookings/new`, `/provider-services`, `/provider-bookings`, `/admin-approvals`, `/admin-bookings`, and `/provider-application` call the backend. All role dashboards (`dashboard`, `vet-dashboard`, `provider-dashboard`, `admin-dashboard`), analytics, payments, reviews, users, vet appointments, patient records, and availability pages are **static mockups with hardcoded dummy data**, and `PawCareContext.tsx` still mutates `localStorage` + `seedData.ts` for non-auth actions.
3. `Assist/pawcare-hub-frontend/` — Complete, cohesive Bento-Grid UI/UX implementation and `DESIGN_SYSTEM.md` (Warm Orange `#F26419`, Deep Espresso `#240702`, Soft Cream `#FBFBE8`, Soft Lavender `#E6D7FF`, Pistachio `#C8E283`, Rose `#FAD4E8`, Peach `#FFBE6B`, Deep Plum `#310E68`) plus `Assist/Requriement.pdf` (SRS). This design has not yet been integrated into `frontend/`.

Additionally, `node_modules` is not installed in `backend/` or `frontend/`, no `.env` or `.env.example` exists, and there are stray duplicate artifacts (`backend/backend/src/payments/dto/simulate-payment.dto.ts` empty file, `frontend/PawCareUi-main/PawCareUi-main/`, `backend/src/payments/dto/process-refund.dto.ts` empty file).

---

## 2. Features Already Implemented (Verified in Source)

### Backend (`backend/src/`)
- **Users Registration & Login (`users/`)**: Email normalization, duplicate email check (`409 Conflict`), `bcrypt` password hashing, strong password & BD phone DTO validation, public registration forces `UserRole.PET_OWNER`, provider application submission & admin approve/reject workflow with transactions.
- **Pets CRUD (`pets/`)**: `POST /pets`, `GET /pets`, `GET /pets/:id`, `PATCH /pets/:id`, `DELETE /pets/:id` with owner scoping (`ownerId`), weight unit validation (`g` / `kg`).
- **Services CRUD (`services/`)**: Public `GET /services`, `GET /services/:id` (active only); provider `GET /services/provider/mine`, `POST /services`, `PATCH /services/:id`, `DELETE /services/:id` (soft deactivation).
- **Availability (`availability/`)**: Weekly schedule (`ProviderAvailability`) and date exceptions (`AvailabilityException`) CRUD, plus `GET /availability/slots?serviceId=&date=` computing 15-minute intervals against working hours and active bookings.
- **Bookings (`bookings/`)**: Transactional booking creation rechecking overlapping `PENDING`/`CONFIRMED` bookings, status transitions (`PENDING -> CONFIRMED/REJECTED`, `CONFIRMED -> COMPLETED`), provider cancellation request + admin review, owner refund request + admin review/process, replacement booking linkage (`rebookedFromBookingId`).
- **Payments (`payments/`)**: Basic `Payment` entity and `POST /payments`, `PATCH /payments/:id/simulate`, `GET /payments/my` validating price from DB service record.
- **Medical Records (`medical-records/`)**: `POST /medical-records` (with unique `bookingId` index), `GET /medical-records/my` (vet), `GET /medical-records/pet/:petId` (pet owner only, strips veterinarian password).
- **Notifications (`notifications/`)**: In-app notification persistence, unread count, mark one/all read, delete, and safe non-blocking notification dispatch from `BookingsService`.

### Assist Reference (`Assist/pawcare-hub-frontend/`)
- Complete Bento-Grid UI components (`shared.tsx`, `AuthPage.tsx`, `ProfilePage.tsx`, `AIPetCareHub.tsx`, `OwnerDashboard`, `VetDashboard`, `ProviderDashboard`, `AdminDashboard`, and all role-specific management views).

---

## 3. Features Partially Implemented

| Area | Current State | Gap |
|---|---|---|
| **Authentication** | `express-session` cookie auth in `UsersController` and `AuthGuard` | Authoritative stack requires **JWT** authentication (`Authorization: Bearer`), token expiry handling, and clean `AuthModule`. |
| **User Roles** | Uses `SERVICE_PROVIDER` enum | Requirements specify `SERVICE_STAFF` (while preserving compatibility with existing `SERVICE_PROVIDER` tests/flows). |
| **Database Config** | TypeORM `better-sqlite3` with `synchronize: true` in dev | Lacks `PRAGMA foreign_keys = ON`, TypeORM migrations (`synchronize: false` for schema management), and idempotent dev seed script. |
| **Bookings & Slots** | Uses virtual 15-min intervals from weekly schedule | Lacks explicit `TimeSlot` entity/statuses (`AVAILABLE`, `RESERVED`, `COMPLETED`, `UNAVAILABLE`), unique `bookingRef`, pet-owner direct cancellation + slot release, and `RescheduleRequest` workflow. |
| **Payments** | Uses `PENDING`/`SUCCEEDED`/`FAILED`/`REFUNDED` | Lacks `UNPAID`/`PENDING_GATEWAY`/`PAID`/`FAILED` lifecycle, `transactionRef` generation, server-side gateway callback verification, idempotent confirmation, advance payment info, and receipt generation endpoint. |
| **Medical Records** | Vet can create record only after booking is already `COMPLETED` | Vet needs to view assigned pet's profile & prior history during checkup, save exam notes/care advice/follow-up date, and complete the appointment atomically. |
| **Frontend Integration** | Mixed static mockups + partial API calls + `localStorage` context | Assist Bento-Grid UI components not integrated; dashboards, payments, reviews, vet clinical workflow, admin analytics, notifications bell, and profile settings are disconnected or static. |

---

## 4. Missing Features

1. **Backend `AuthModule` (JWT)** with `JwtService`, `AuthGuard` supporting Bearer JWT, token expiry/invalidity handling, and `PATCH /auth/profile` (or `PATCH /users/me`).
2. **Backend `DepartmentsModule` & `ServiceCategories`**: `Department` entity (`Veterinary Department`, `Grooming and Boarding Department`), `ServiceCategory` entity, `StaffProfile` entity.
3. **Backend `TimeSlot` entity & management**: Explicit slots linked to service/staff/department, DB-level unique reservation constraint, automatic release on cancellation, and reschedule slot swap.
4. **Backend `RescheduleRequest` entity & endpoints**: Request reschedule by pet owner, approve/reject by assigned vet/staff with atomic slot swap.
5. **Backend Pet Photo Upload**: `POST /pets/:id/photo` with MIME type (`image/jpeg`, `image/png`, `image/webp`) and file size validation, plus static serving.
6. **Backend `ReviewsModule`**: `Review` entity (1–5 stars, comment, 1 review per `COMPLETED` booking by owning `PET_OWNER`), public/service reviews, admin review monitoring.
7. **Backend `DashboardModule` / Admin Module**: Database-driven analytics (summary counts, revenue trends, booking trends, bookings by department/status, popular services), user listing & status management (activate/suspend/deactivate), staff/vet creation & profile management, payment & cancellation monitoring.
8. **Backend `FaqModule`**: `GET /faq` covering bookings, payments, cancellations, grooming/boarding prep, and vet visit prep.
9. **Backend Seed Script & Migrations**: TypeORM migrations + idempotent `npm run seed` creating Labonno (`labonno@gmail.com`), Masum (`masum@gmail.com`), Mini (`mini@gmail.com`), Rifat (`rifat@gmail.com`) with `Pawcare123!` hashed via bcrypt, plus sample departments, services, slots, pets, bookings, payments, medical records, reviews, and notifications.
10. **Optional Email Notifications**: Graceful SMTP email dispatch when configured without breaking booking transactions if unconfigured.
11. **Frontend Public & Authenticated Integration**:
    - Consistent Assist Bento-Grid layout (`AppShell`) with live notifications dropdown, search/navigation, and footer (`© 2026 PawCare Hub. All Rights Reserved. Developed by Farhana Karim Labonno.`).
    - Public Homepage, Services Catalog, Service Details/Availability, FAQ (with all 5 required topics), Login (with dev demo quick-fill), and Registration.
    - Full Pet Owner portal (Dashboard, Pets + Photo Upload + Pet Details w/ booking & medical history, Guided Booking Flow, Sandbox Payment Checkout & Printable Receipt, Payment History, Bookings w/ Cancel & Reschedule, Medical Records, Reviews, Notifications, Profile).
    - Full Veterinarian portal (Dashboard, Appointments Accept/Decline, Pet Profile & Prior History, Clinical Record Form completing appointment, Availability & Slots, Profile).
    - Full Service Staff portal (Dashboard, Services CRUD, Availability & Slots, Bookings filter by date/status & Confirm/Cancel/Complete without medical notes exposure, Profile).
    - Full Admin portal (Dashboard w/ real DB charts, Users & Status Management, Staff/Vet Onboarding & Provider Approvals, Departments & Categories, Services, Bookings & Reschedules/Cancellations, Payments, Reviews, Analytics).

---

## 5. Existing Bugs & Security Issues Found

1. **Dependencies Missing**: `node_modules` not installed in `backend/` and `frontend/`, so tests and builds cannot run until `npm install`.
2. **Auth Mismatch**: `frontend/src/context/PawCareContext.tsx` uses `http://127.0.0.1:3001` while `pets/page.tsx`, `bookings/page.tsx`, `bookings/new/page.tsx`, and `admin-bookings/page.tsx` hardcode `http://localhost:3001`. Cookies set on `127.0.0.1` are not sent to `localhost` in browsers if origins differ! Moving to `NEXT_PUBLIC_API_URL` + JWT `Authorization: Bearer` header eliminates cross-host cookie bugs.
3. **Silent LocalStorage Fallback in `PawCareContext.tsx`**: `addPet`, `createBooking`, `addService`, `addVetNote`, `addReview`, etc. mutate browser `localStorage` instead of calling the NestJS backend, causing state divergence and fake successes.
4. **Static Mock Dashboards**: `dashboard/page.tsx`, `vet-dashboard/page.tsx`, `admin-dashboard/page.tsx`, `admin-analytics/page.tsx`, `admin-users/page.tsx`, `admin-payments/page.tsx`, `admin-reviews/page.tsx`, `vet-appointments/page.tsx`, `vet-patients/page.tsx`, `patient-records/page.tsx`, `provider-dashboard/page.tsx` display hardcoded mock arrays and bypass auth guards completely.
5. **SQLite Foreign Key Enforcement**: `database.config.ts` does not execute `PRAGMA foreign_keys = ON`, meaning TypeORM `onDelete` cascades/restricts are not enforced by SQLite at runtime.
6. **Privilege / Role Gaps**:
   - `Assist` `AuthPage.tsx` allowed selecting `vet` or `provider` during public registration; public registration MUST only create `PET_OWNER` accounts (enforced on both backend DTO/service and frontend form).
   - `Assist` `AppShell` had a client-side `switchRole` button that switched roles in memory without server authentication — MUST be removed from authenticated production/backend sessions so roles are strictly enforced by the server JWT.
   - Veterinarians currently have no endpoint to read a pet's prior medical records when assigned to a booking (`GET /medical-records/pet/:petId` only allows `PET_OWNER`).
   - Service Staff (`SERVICE_STAFF` / `SERVICE_PROVIDER`) must never receive `pet.medicalNotes` or `MedicalRecord` data in booking responses (`BookingsService.findAllByProvider` currently loads `pet: true`, which includes `pet.medicalNotes`!). That is a **privacy leak** violating BR-11 / NFR-PRV-02.
7. **Unused/Empty & Duplicate Files**:
   - `backend/backend/src/payments/dto/simulate-payment.dto.ts` (0 bytes)
   - `backend/src/payments/dto/process-refund.dto.ts` (0 bytes)
   - `frontend/PawCareUi-main/PawCareUi-main/` (nested duplicate template)
8. **Missing `.env.example`**: `backend/src/main.ts` throws `SESSION_SECRET is missing from the environment` if `.env` is absent, and no `.env.example` documents required variables.

---

## 6. Functionality That Must Be Preserved

- All existing passing backend endpoints and DTO validations (`users`, `pets`, `services`, `availability`, `bookings`, `payments`, `medical-records`, `notifications`) and their existing unit/e2e test contracts (upgraded cleanly to support JWT + session compatibility where needed).
- Existing provider application approval workflow (`ProviderApplication` entity and admin approve/reject endpoints).
- Existing cancellation request & refund request workflow (extended to also allow pet-owner cancellation of eligible bookings and reschedule requests).
- Existing offline deterministic AI Pet Care Hub (`Assist/pawcare-hub-frontend/src/components/ai/AIPetCareHub.tsx`) as a value-add helper inside the integrated frontend (with clear safety disclaimer).
- The `Assist/` folder and its original contents untouched.
