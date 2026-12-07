# PawCare Hub

Full-stack veterinary clinic, pet care booking, and medical records platform built with **NestJS**, **SQLite + TypeORM**, and **Next.js (React 19 + Tailwind CSS v4)**.

© 2026 PawCare Hub. All Rights Reserved. Developed by Farhana Karim Labonno. Asssisted By Rifat Bin Alam

---

## Quick Checklist Before You Open the Browser

If you skip starting the backend, Login and Register will show **`Failed to fetch` / `Cannot connect to the backend API`** because the website on port `3000` needs the NestJS API running on port `3001`.

Follow these steps in order from the **main project folder** (`PawCareHub-main/`).

---

## 1. First-Time Setup (Do Once)

### Step 1 — Check Node.js

```bash
node -v
npm -v
```

*(Recommended: Node.js 20+)*

### Step 2 — Create Environment Files

**Git Bash / macOS / Linux:**

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

**Windows PowerShell:**

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env.local
```

### Step 3 — Install Packages

```bash
npm install
npm --prefix backend install
npm --prefix frontend install
```

### Step 4 — Create & Seed the SQLite Database

The database is stored at **`backend/pawcarehub.sqlite`** (TypeORM SQLite file, not `.db`).

```bash
npm --prefix backend run migration:run
npm --prefix backend run seed
```

---

## 2. How to Start & Open the App (Every Time)

Always start **BOTH** backend (`3001`) and frontend (`3000`).

### Option A — Single Command (Easiest)

Run this in your VS Code terminal from `PawCareHub-main/`:

```bash
npm run dev
```

Wait ~5–10 seconds until the terminal prints **both**:
- `Open PawCare Hub Web App in browser: http://localhost:3000`
- `PawCare Hub API (REST backend) running at http://127.0.0.1:3001`

Then Ctrl+Click **`http://localhost:3000`** in the terminal (or open it in Chrome/Edge).

> **Important:** Do **not** open `http://127.0.0.1:3001` in your browser to view the site — that is only the backend API (`"Hello World!"`). Always open **`http://localhost:3000`**.

### Option B — Two Separate Terminals (If You Prefer)

**Terminal 1 (Backend API — must stay running):**

```bash
npm --prefix backend run start:dev
```

**Terminal 2 (Frontend Website — must stay running):**

```bash
npm --prefix frontend run dev
```

---

## 3. Demo Accounts (Password: `Pawcare123!`)

Once `http://localhost:3000/login` opens, you can click the demo quick-fill buttons or type these credentials:

| Role | Name | Email | Password | Portal |
|---|---|---|---|---|
| Pet Owner | Labonno | `labonno@gmail.com` | `Pawcare123!` | `/dashboard` |
| Veterinarian | Masum | `masum@gmail.com` | `Pawcare123!` | `/vet-dashboard` |
| Service Staff | Mini | `mini@gmail.com` | `Pawcare123!` | `/provider-dashboard` |
| Admin | Rifat | `rifat@gmail.com` | `Pawcare123!` | `/admin-dashboard` |

> Public registration (`/register`) creates **Pet Owner** accounts only. Staff accounts are created by Admin inside `/admin-users`.

---

## 4. Why "Failed to Fetch" Happens & How to Fix It

If Login or Register shows **`Failed to fetch`** or **`Cannot connect to the backend API`**:

1. **Backend is not running**: Make sure you ran `npm run dev` from `PawCareHub-main/` (not inside `frontend/`), or keep Terminal 1 running `npm --prefix backend run start:dev`.
2. **Backend is still compiling**: Wait until `PawCare Hub API (REST backend) running at http://127.0.0.1:3001` appears in the terminal, then click Login/Register again.
3. **Missing `.env.local`**: Check that `frontend/.env.local` exists and contains:
   ```env
   NEXT_PUBLIC_API_URL=http://127.0.0.1:3001
   ```
4. **Wrong browser URL / stale server**: Always use `http://localhost:3000`, not `127.0.0.1:3001`.

---

## 5. Database Management Commands

```bash
# Apply SQLite migrations
npm --prefix backend run migration:run

# Revert last migration
npm --prefix backend run migration:revert

# Re-run idempotent seed safely
npm --prefix backend run seed

# Create a custom Admin account
npm --prefix backend run admin:create
```

---

## 6. Testing & Production Build Commands

Run these after code edits or before project evaluation:

```bash
# 1. Backend build, unit tests, and E2E tests
npm --prefix backend run build
npm --prefix backend test
npm --prefix backend run test:e2e

# 2. Frontend ESLint and Next.js production build
npm --prefix frontend run lint
npm --prefix frontend run build
```

*(In Windows PowerShell 5.1, run commands line by line or separate them with `;` instead of `&&`.)*

---

## 7. Folder Overview

- `backend/` — NestJS API, TypeORM entities, migrations, seed, `pawcarehub.sqlite`, Jest unit & E2E tests
- `frontend/` — Next.js 16 App Router website & role dashboards
- `Assist/` — Preserved original reference materials & UI design
- `PROJECT_AUDIT.md` & `IMPLEMENTATION_PLAN.md` — Audit and implementation documentation
