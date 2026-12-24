# Campus Flow

**Campus Flow** is a 10-stage college admission tracking and counter workflow web application built for **K. K. Wagh College**. It replaces manual paper/queue guesswork on admission days by giving students live mobile progress tracking while helping counter staff and administrators process and monitor admissions cleanly.

> Note: Unconfirmed college procedures, counter instructions, room locations, and phone numbers remain set to `"To be confirmed"` until finalized by the college.

---

## 1. User Roles

| Role | Entry Route | How Access Works | Main Responsibilities |
| --- | --- | --- | --- |
| **Student** | `/` → `/journey` | No password account. Enters **CAP Admission Number / Application ID** and the **last 4 digits of their mobile number** to receive a `12h` `STUDENT` JWT stored in `sessionStorage`. | View live 10-stage progress, current stage location & directions, category-specific document checklists, A.Y. 2025-26 fee summary, and help desk contact (`Need help?`). |
| **Staff** | `/login` → `/staff` | Email + password login (`8h` `STAFF` JWT). Reloaded from DB (`isActive`, `tokenVersion`, assigned stages) on every request. | Work assigned stage queue (**Waiting** / **Completed** tabs), inspect student detail, confirm/update **Category** at Steps 1 & 3, assign **Fee Category** at Step 7, mark stages complete (capturing DTE receipt number at Step 8), and correct/reset stages with mandatory reason and audit trail. |
| **Admin** | `/login` → `/admin/*` | Email + password login (`8h` `ADMIN` JWT). Cannot act on stage queues by default (`ADMIN_CAN_ACT_ON_STAGES = false`). | Monitor overview KPIs, busiest stage, department & staff reports (`/admin`); search, inspect, unlock CAP-locked students, and export CSV (`/admin/students`); audit activity (`/admin/activity`); manage staff accounts/stages (`/admin/staff`); import `.csv`/`.xlsx` lists (`/admin/import`); manage stages, department locations/phones, categories, and checklists (`/admin/settings`). |

---

## 2. The 10 Admission Stages & Core Features

Stages progress sequentially from `1` to `10` (`Step 1` starts `PENDING`; `Steps 2–10` start `LOCKED` and unlock one by one):

| Order | Stage Name | Default Location | Special Rules / Notes |
| --- | --- | --- | --- |
| `01` | **Reception** | `Ground Floor` | Confirms the student's **Category** before completion (`categoryConfirmed` becomes `true` once Step 1 completes). |
| `02` | **Seat Acceptance & Form Submission** | `To be confirmed` | Instructions seeded; location to be confirmed. |
| `03` | **Original Documents Verification & Submission** | Department-specific | Uses per-department `StageLocation` when set; shows Admission document checklist; Step 3 staff may also update **Category**. |
| `04` | **Scholarship Verification** | `Third Floor` | Shows Scholarship eligibility checklist; instructions to be confirmed. |
| `05` | **ERP Registration** | Department-specific | Uses per-department `StageLocation` when set; order relative to 5–7 to be confirmed. |
| `06` | **Photo, Signature & Thumb Verification** | `Admission Centre, Third Floor` | Order relative to 5–7 to be confirmed. |
| `07` | **Fees Payment** | `Admission Centre, Third Floor` | Assigned staff must select a **Fee Category** (A.Y. 2025-26) before marking Step 7 complete (`FEE_CATEGORY_REQUIRED`); display-only fee breakdown (`₹237` mandatory insurance included), no payment gateway. |
| `08` | **DTE Confirmation** | `Admission Centre, Third Floor` | Requires **Confirmation letter receipt number** (`requiresReference` is locked `true`). |
| `09` | **Academic Bank of Credits** | `Admission Centre, Third Floor` | Instructions to be confirmed. |
| `10` | **Institute ID Card** | `Admission Centre, Third Floor` | Completing Step 10 marks the student's overall `Journey` as `COMPLETED`. |

### Main Features
- **Three Separate Category Concepts:**
  1. **Category** (`AdmissionCategory`: Open, SC, ST, VJ/DT, NT-A..D, OBC, SBC, EWS, SEBC) — drives document checklists and is confirmed by Reception/Step 3 staff on `Journey.categoryId`.
  2. **Admission Category** (`AdmittedStudent.admissionCategory` / `SeatType` from merit-list import) — read-only display of allotted seat code.
  3. **Fee Category** (`FeeCategory`, A.Y. 2025-26) — 15 schedules chosen manually by Step 7 staff (`To be confirmed` until set).
- **Stage Correction & Cascading Locks:** Reverting a completed stage returns that stage to `PENDING`, locks all subsequent completed stages, and logs separate append-only `ActivityLog` entries sharing one `correctionEventId`.
- **Category-Wise Checklists:** Separate `ADMISSION` and `SCHOLARSHIP` checklists with category overrides (`isConditionalOverride`, `noteOverride`) and visual-only student packing checkboxes.
- **CSV / Excel Import & Filtered CSV Export:** All-or-nothing single-transaction import (up to `5 MB` and `5,000` rows, supporting 8-column CSV and 14-column merit-list `.xlsx`, skipping existing journeys) and filtered Admin CSV export with UTF-8 BOM, spreadsheet formula neutralization, `Cache-Control: no-store`, audit count logging, and no mobile/email columns.

---

## 3. Tech Stack & Folder Structure

- **Runtime:** Node.js `24.x` (plain JavaScript ES modules, no TypeScript)
- **Frontend:** React `^19.3.1`, Vite `^8.4.3`, Tailwind CSS `^4.3.5` (`@tailwindcss/vite`), React Router `^8.5.4`, `lucide-react`, `@fontsource/ibm-plex-sans`, `@fontsource/ibm-plex-mono`
- **Backend:** Express `^5.1.0`, Helmet, CORS, Zod, `bcrypt`, `jsonwebtoken`, `express-rate-limit`, `multer`, `csv-parse`, `read-excel-file`
- **Database:** PostgreSQL on Neon via Prisma ORM `^7.0.0` (`prisma-client-js`, `@prisma/adapter-pg`, `pg`, `prisma.config.js`)

```text
Campus-Flow/
├── backend/
│   ├── prisma/
│   │   ├── migrations/              # Additive PostgreSQL migrations
│   │   ├── dummyStudentFields.js    # Deterministic dummy merit/seat generator
│   │   ├── schema.prisma            # Models, relations, enums, indexes
│   │   └── seed.js                  # Idempotent dev & --prod seed
│   ├── scripts/
│   │   ├── backfill-dummy-students.js # Dry-run / --apply backfill for TEST000001..001200
│   │   ├── reset-demo.js              # Host-confirmed demo journey reset script
│   │   └── test-*.js                  # 8 API & integration test suites
│   ├── src/
│   │   ├── config/                    # Zod env validation + permissions flag
│   │   ├── lib/                       # Prisma client, JWT, CAP normalization, fees, import, CSV export
│   │   ├── middleware/                # Auth, student auth, rate limiters, error/404 handlers
│   │   ├── routes/                    # health, auth, student, staff, admin, adminImport, adminManage
│   │   ├── app.js                     # Express app, Helmet, strict CORS, route mounts
│   │   └── server.js                  # HTTP listener and graceful shutdown
│   ├── .env.example
│   ├── package.json
│   └── prisma.config.js               # Prisma v7 DIRECT_URL + seed command
├── frontend/
│   ├── public/                        # favicon.svg
│   ├── src/
│   │   ├── components/                # admin/, auth/, layout/, staff/, student/, ui/
│   │   ├── context/                   # AuthContext
│   │   ├── data/                      # Stage/login display helpers
│   │   ├── hooks/                     # API polling & data hooks
│   │   ├── lib/                       # api.js (student + staff/admin isolation), formatters
│   │   ├── pages/                     # Route pages for /, /journey, /login, /staff, /admin/*
│   │   ├── App.jsx
│   │   ├── index.css                  # Tailwind v4 @theme tokens & motion classes
│   │   └── main.jsx
│   ├── .env.example
│   ├── package.json
│   ├── vercel.json                    # Existing Vercel SPA rewrite config
│   └── vite.config.js
├── docs/
│   ├── sample-students-import.csv     # Sample 8-column import template (TEST900001+)
│   └── security-notes.md              # npm audit review, rate-limit math, stage 5-7 reorder guide
├── .gitignore
├── DEPLOY.md                          # Step-by-step production deployment & operations guide
└── README.md
```

---

## 4. Local Setup (Windows PowerShell)

Open two PowerShell terminals in the repository root.

### Backend (`backend/`)

```powershell
cd backend
npm install
Copy-Item .env.example .env
```

Edit `backend/.env` and set your local values (never commit `.env`):
- **Required startup variables** (`src/config/env.js` fails fast if missing/invalid):
  - `PORT` (e.g. `5000`)
  - `NODE_ENV` (`development`, `test`, or `production`)
  - `DATABASE_URL` (Neon pooled connection string)
  - `DIRECT_URL` (Neon direct connection string, used by `prisma.config.js`)
  - `FRONTEND_ORIGIN` (`http://localhost:5173` locally)
  - `JWT_SECRET` (random 32+ chars, min 12 unique chars, no placeholders)
- **Optional runtime defaults:** `JWT_EXPIRES_IN`, `LOGIN_RATE_LIMIT_WINDOW_MS`, `LOGIN_RATE_LIMIT_MAX`, `STUDENT_JWT_EXPIRES_IN`, `STUDENT_RATE_LIMIT_WINDOW_MS`, `STUDENT_RATE_LIMIT_MAX`, `STUDENT_JOURNEY_RATE_LIMIT_MAX`, `STAFF_RATE_LIMIT_MAX`, `ADMIN_RATE_LIMIT_MAX`, `ADMIN_IMPORT_RATE_LIMIT_MAX`
- **Seed variables** (used by `prisma/seed.js` / `test-*.js`):
  - Development: `SEED_PASSWORD`
  - Production (`--prod` / `NODE_ENV=production`): `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_STAFF_PASSWORD`, `SEED_DUMMY_STUDENTS`

Apply migrations, generate the Prisma client, seed the database, and start the API:

```powershell
npx prisma migrate deploy
npx prisma generate
node prisma/seed.js
npm run dev
```

*(Optional backfill for older seeded `TEST000001–TEST001200` rows: preview first with `node scripts/backfill-dummy-students.js`, then apply with `node scripts/backfill-dummy-students.js --apply`.)*

### Frontend (`frontend/`)

```powershell
cd frontend
npm install
Copy-Item .env.example .env
```

Confirm `frontend/.env` defines `VITE_API_URL=http://localhost:5000` (matching backend `PORT`), then run:

```powershell
npm run dev
```

Open `http://localhost:5173`. Local seeded accounts use the password you set in `SEED_PASSWORD` (`admin@example.com` for admin, `staff1@example.com`..`staff10@example.com` for stages 1–10), and seeded dummy students are in the `TEST000001` range for local testing only.

---

## 5. Tests & Build Commands

Run backend integration tests from `backend/` (`NODE_ENV=development`, targeting the development database):

```powershell
node scripts/test-auth.js
node scripts/test-student.js
node scripts/test-staff.js
node scripts/test-checklists.js
node scripts/test-admin.js
node scripts/test-admin-manage.js
node scripts/test-import.js
node scripts/test-hardening.js
```

Build and preview the production frontend bundle from `frontend/`:

```powershell
npm run build
npm run preview
```

---

## 6. Deployment on Render & Neon

Full production checklist, shell seeding steps, backup/restore (`pg_dump`/`pg_restore`), and rollback steps are documented in [DEPLOY.md](./DEPLOY.md).

1. **Database (Neon):** Provision a dedicated production Neon database. Use `?sslmode=verify-full` on both the pooled `DATABASE_URL` and direct `DIRECT_URL`.
2. **Backend (Render Web Service):**
   - **Root Directory:** `backend`
   - **Node Version:** `24.x` (`package.json` `"engines"`)
   - **Build Command:** `npm install --include=dev && npm run build` (runs `prisma generate && prisma migrate deploy`)
   - **Start Command:** `npm start` (`node src/server.js`)
   - **Health Check Path:** `/api/health`
   - Configure all required backend env vars (`NODE_ENV=production`, `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `FRONTEND_ORIGIN` set to the exact frontend origin with no trailing slash). Render free-tier web services sleep after idle periods (~1 minute cold wake); wake `/api/health` before live counters or use an always-on plan.
3. **Frontend (Render Static Site):**
   - **Root Directory:** `frontend`
   - **Build Command:** `npm run build`
   - **Publish Directory:** `dist`
   - Set **build-time** `VITE_API_URL` to your Render backend URL (no trailing slash; changing it requires a rebuild).
   - Add a Render **Redirects/Rewrites** rule (`Source: /*`, `Destination: /index.html`, `Action: Rewrite`) so refreshing `/journey`, `/staff`, `/admin/*`, or `/login` resolves cleanly instead of returning `404`.
   - *(Note: `frontend/vercel.json` remains in the repository as an unused legacy Vercel config and is ignored by Render; [DEPLOY.md](./DEPLOY.md) covers the full Render Web Service + Static Site setup.)*
4. **Post-Deploy Setup:** Run `node prisma/seed.js --prod` from your laptop with temporary shell env vars (`SEED_DUMMY_STUDENTS="false"`), verify `trust proxy = 1` real client IP behavior on Render, and verify `/api/health` plus admin, staff, and student flows.

---

## 7. Security, Limitations, Assumptions & Future Scope

### Security Summary
- Passwords hashed with `bcrypt`; `User.passwordHash` is omitted globally in Prisma queries (`src/lib/prisma.js`).
- Protected staff/admin requests reload the user, active status, `tokenVersion`, and stage assignments from PostgreSQL on every call (never trusting role or stages solely from the JWT).
- Student tokens (`STUDENT` audience, `sessionStorage`) and staff/admin tokens (`localStorage`) are isolated and never sent to `/api/health` or cross-role routes.
- Production mode enables `app.set("trust proxy", 1)`, strict single-origin `CORS`, `helmet()`, and stack-frame-only `5xx` error logs (omitting error messages, query strings, request bodies, tokens, CAP numbers, and mobile numbers).
- Rate limits in 15-minute windows: failed login `20`/IP, failed student entry `300`/IP + `5`-attempt 15-minute CAP lock (admin-unlockable), authenticated per-identity limits of `750` (student journey), `1200` (staff), `1500` (admin), `60` (import). See [docs/security-notes.md](./docs/security-notes.md) for `npm audit` details (`0` frontend findings; `5` indirect/bounded backend findings left unforced).

### Known Limitations
- **CAP Lockout Trade-off:** Entering 5 wrong mobile digits locks verification for that CAP number for 15 minutes even if entered by another person; admins can unlock affected students in Admin Students.
- **Polling Updates:** Screens refresh via HTTP polling (`15s` student/staff, `30s` admin) rather than WebSockets.
- **In-Memory Rate Limiting:** Default `express-rate-limit` memory store resets on restart and assumes a single backend instance.
- **App-Layer Audit Immutability:** `ActivityLog` and `AdminAuditLog` are append-only by application code; database triggers or revoked `UPDATE`/`DELETE` grants are not yet applied.
- **Bundle Size Warning:** Production `vite build` reports a single main JS chunk slightly over `500 kB`.

### College Assumptions (`To be confirmed`)
- Counter instructions for Stages `3–10`, Stage `2` location, and department-specific Stage `3` & `5` room locations.
- Final ordering of **Stages 5–7** (`ERP Registration`, `Photo, Signature & Thumb Verification`, `Fees Payment` — foreign keys target `Stage.id`, so order can be updated before admission opens).
- Whether `ADMIN` accounts may act on stage queues (`ADMIN_CAN_ACT_ON_STAGES` in `backend/src/config/permissions.js`, currently `false`).
- Real department coordinator phone numbers and fallback counter phone (`"To be confirmed"`).
- Official college document checklist wording, A.Y. 2025-26 fee eligibility rules, official CAP/Application ID format rules, and DTE choice codes for departments not in the 5-department sample.

### Future Scope
- **Flexible Multi-Sheet Excel Import (`Prompt 24`, on hold):** Detect headers below title rows across all sheets, confirm/edit suggested column mappings, choose per-sheet defaults for missing columns, map unknown categories/departments interactively, and report errors by sheet + row.
- **DB-Level Immutability & Multi-Instance Scaling:** Postgres triggers/role grants on audit tables and shared rate-limit storage if running multiple backend replicas.
- **Real-Time Push & Route Splitting:** Optional SSE/WebSocket updates and code-split admin bundles.
