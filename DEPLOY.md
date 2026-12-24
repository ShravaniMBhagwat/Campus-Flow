# Deployment Guide (Campus Flow)

Deploy both the **Render Web Service** (backend) and **Render Static Site** (frontend) from **`main`** after merging your pull request from `feature/working-flow` (not directly from `feature/working-flow`).

> **Pre-merge check:** Ensure `main` includes the `"engines": { "node": "24.x" }` fields in both `backend/package.json` and `frontend/package.json` before deploying (tested locally on Node `v24.14.0`).

---

## 1. Hosting Settings (Monorepo Targets)

### Backend on Render (Web Service)
- **Branch:** `main`
- **Root Directory:** `backend`
- **Node Version:** pinned via `"engines": { "node": "24.x" }` in `backend/package.json`
- **Build Command:** `npm install --include=dev && npm run build`
  - `--include=dev` is required so the `prisma` CLI (`devDependencies`) is installed even when `NODE_ENV=production`.
  - `npm run build` runs `prisma generate && prisma migrate deploy` using **`DIRECT_URL`**.
- **Start Command:** `npm start` (`node src/server.js`, binds `env.PORT` and queries Neon via pooled **`DATABASE_URL`**)
- **Health Check Path:** `/api/health`
- **Free-tier sleep & demo-day note:** Render free-tier web services spin down after idle periods and take about 1 minute to wake up on the next request. For demo day or live admission counters, use an always-on Render instance or open `<render-backend-url>/api/health` a few minutes before the demo.

### Frontend on Render (Static Site)
- **Branch:** `main`
- **Root Directory:** `frontend`
- **Node Version:** pinned via `"engines": { "node": "24.x" }` in `frontend/package.json`
- **Build Command:** `npm run build`
- **Publish Directory:** `dist`
- **SPA Routing (Render Redirects/Rewrites):** In the Render Static Site **Redirects/Rewrites** settings, add a **Rewrite** rule:
  - **Source:** `/*`
  - **Destination:** `/index.html`
  - **Action:** `Rewrite`
  This ensures refreshing `/journey`, `/staff`, `/admin/*`, or `/login` loads the React app instead of returning a `404`. *(Note: `frontend/vercel.json` in the repo is an unused legacy Vercel config and is ignored by Render.)*
- **Build-time env note:** `VITE_API_URL` is read at **build time** (no `localhost` fallback exists). Changing `VITE_API_URL` requires a manual rebuild/redeploy of the Render Static Site.

---

## 2. Environment Variables per Service

Startup fails fast if any required backend variable is missing or `JWT_SECRET` is weak or uses a placeholder.

### Backend (Render Web Service)
| Variable | Classification | Value / Notes |
| --- | --- | --- |
| `DATABASE_URL` | **Secret** | Neon **pooled** (`-pooler`) production URL ending with `?sslmode=verify-full` |
| `DIRECT_URL` | **Secret** | Neon **direct** (non-pooler) production URL ending with `?sslmode=verify-full` (used by `prisma migrate deploy` during build, and also required by `src/config/env.js` at runtime startup) |
| `JWT_SECRET` | **Secret** | Random 32+ char secret (`openssl rand -hex 32`) |
| `NODE_ENV` | Public / Config | `production` |
| `PORT` | Public / Config | Render injects `PORT` automatically (or `5000` locally) |
| `FRONTEND_ORIGIN` | Public / Config | Exact production Render Static Site URL (`https://<your-frontend>.onrender.com`), **no trailing slash** |
| `JWT_EXPIRES_IN` | Public / Config | Optional, default `"8h"` |
| `STUDENT_JWT_EXPIRES_IN` | Public / Config | Optional, default `"12h"` |
| `LOGIN_RATE_LIMIT_WINDOW_MS` | Public / Config | Optional, default `900000` |
| `LOGIN_RATE_LIMIT_MAX` | Public / Config | Optional, default `20` (failed attempts per IP) |
| `STUDENT_RATE_LIMIT_WINDOW_MS` | Public / Config | Optional, default `900000` |
| `STUDENT_RATE_LIMIT_MAX` | Public / Config | Optional, default `300` (failed attempts per IP) |
| `STUDENT_JOURNEY_RATE_LIMIT_MAX` | Public / Config | Optional, default `750` (per journey ID / 15 min) |
| `STAFF_RATE_LIMIT_MAX` | Public / Config | Optional, default `1200` (per staff user ID / 15 min) |
| `ADMIN_RATE_LIMIT_MAX` | Public / Config | Optional, default `1500` (per admin user ID / 15 min) |
| `ADMIN_IMPORT_RATE_LIMIT_MAX` | Public / Config | Optional, default `60` (per admin user ID / 15 min) |

### Frontend (Render Static Site)
| Variable | Classification | Value / Notes |
| --- | --- | --- |
| `VITE_API_URL` | **Public (embedded in browser bundle)** | Exact Render Web Service URL (`https://<your-api>.onrender.com`), **no trailing slash** |

> Never place database URLs, JWT secrets, or seed passwords in any `VITE_*` variable.

---

## 3. Deployment Order (Step-by-Step)

Because backend CORS needs the Static Site URL and the frontend build needs the Web Service URL:

1. **(a) New Neon production database:** Create a separate Neon production project/database (never share the development database). Copy both the pooled `DATABASE_URL` and direct `DIRECT_URL` with `?sslmode=verify-full`.
2. **(b) Render backend (temporary origin):** Create the Render Web Service from `main` (`backend` root, settings in Section 1) using a temporary `FRONTEND_ORIGIN` (such as `https://pending-setup.onrender.com`) plus all required secrets. Wait for build + `prisma migrate deploy` + startup, then verify `<render-backend-url>/api/health` returns `{"status":"ok",...,"db":true}`.
3. **(c) Render frontend (Static Site):** Create the Render Static Site from `main` (`frontend` root, publish `dist`, SPA rewrite `/*` -> `/index.html`), set `VITE_API_URL` to the exact Render Web Service URL (**no trailing slash**), and deploy so Vite embeds it at build time.
4. **(d) Update `FRONTEND_ORIGIN` on Render Web Service & redeploy:** Set the backend's `FRONTEND_ORIGIN` to the exact live Render Static Site URL (`https://<your-frontend>.onrender.com`, **no trailing slash**) and redeploy the backend so CORS allows only that origin.
5. **(e) Run the production seed:** Seed initial admin/staff accounts, stages, categories, checklists, and fee categories from your laptop (Section 5).
6. **(f) Verify `trust proxy` & run smoke tests:** Confirm real client IP detection on Render (Section 4) and run the smoke tests (Section 6).

---

## 4. Proxy & Client IP Verification (`trust proxy`)

- In production (`NODE_ENV=production`), `backend/src/app.js` sets `app.set("trust proxy", 1)`.
- **Action required right after deploying on Render:** Trigger a failed `/api/auth/login` or inspect the `X-Forwarded-For` / `RateLimit` behavior on Render to verify that Render sits as **1** reverse-proxy hop in front of Express and that `express-rate-limit` is bucketing by real client IP rather than Render's internal proxy IP.

---

## 5. Production Database Seeding (Laptop Only)

> **WARNING:** Run the production seed **from your laptop against the PRODUCTION database only**. **Never run it against the development database.** Pass secrets only as temporary environment variables in your shell session — **never** save production URLs or passwords to `.env` or any file.

1. In `backend/` in a clean shell session, temporarily export `DATABASE_URL` (production), `NODE_ENV=production`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_STAFF_PASSWORD`, and `SEED_DUMMY_STUDENTS` (`false` for real admission; set `true` only if explicitly loading 1,200 dummy students):
   - Linux/macOS (`bash`):
     ```bash
     export DATABASE_URL="postgresql://..."
     export NODE_ENV=production
     export SEED_ADMIN_EMAIL="admin@college.edu"
     export SEED_ADMIN_PASSWORD="..."
     export SEED_STAFF_PASSWORD="..."
     export SEED_DUMMY_STUDENTS=false
     ```
   - Windows (`PowerShell`):
     ```powershell
     $env:DATABASE_URL="postgresql://..."
     $env:NODE_ENV="production"
     $env:SEED_ADMIN_EMAIL="admin@college.edu"
     $env:SEED_ADMIN_PASSWORD="..."
     $env:SEED_STAFF_PASSWORD="..."
     $env:SEED_DUMMY_STUDENTS="false"
     ```
2. **Verify the target database HOST before seeding** (never print the full connection string):
   ```bash
   node -e "console.log('Target DB host:', new URL(process.env.DATABASE_URL).hostname)"
   ```
3. Run the production seed:
   ```bash
   node prisma/seed.js --prod
   ```
4. Clear temporary shell variables or close that terminal when finished.
- Passwords in production must be >= 12 chars with uppercase, lowercase, and a digit (admin and staff passwords must differ).
- Re-running `seed.js` **never overwrites** admin-edited departments, stages, locations, settings, users, active flags, documents, or removed checklist links.
- `--reset-checklists` is **refused** in production (`NODE_ENV=production` or `--prod`).

---

## 6. `/api/health` & Post-Deploy Smoke Test

1. **API + DB Health:**
   ```bash
   curl -s https://<your-api>.onrender.com/api/health
   ```
   Expect HTTP `200` with `"db": true`.
2. **SPA Refresh Check:** Open `<frontend-url>/journey`, `<frontend-url>/staff`, and `<frontend-url>/admin` directly (and refresh `F5`) — all must serve the React app without a `404`.
3. **Admin Smoke Test:** Sign in on `<frontend-url>/login` with `SEED_ADMIN_EMAIL` -> Overview, Students, Activity, Staff, Import, and Settings load with zero CORS/network errors.
4. **Staff Smoke Test:** Sign in as one seeded staff account -> `/staff` loads its assigned stage queue.
5. **Student Smoke Test:** Enter a verified/imported student's CAP number + last 4 mobile digits on `<frontend-url>/` -> `/journey` loads with the 10-stage route and `Need help?`. (Do not leave fake test journeys behind on a live admission database.)

---

## 7. Backup and Restore

Use the **direct** Neon URL (`DIRECT_URL`, not the `-pooler` URL) for `pg_dump` / `pg_restore`:

- **Manual backup:**
  ```bash
  pg_dump --format=custom --no-owner --no-acl -f campus-flow-backup.dump "<DIRECT_URL>"
  ```
- **Manual restore:**
  ```bash
  pg_restore --clean --if-exists --no-owner --no-acl -d "<DIRECT_URL>" campus-flow-backup.dump
  ```
- Also check **Neon's built-in backup / point-in-time restore (PITR) retention** for your Neon plan tier in the Neon Console (free plans have a shorter restore window than paid plans).

---

## 8. Rollback

- **Backend (Render Web Service):** In Render Dashboard -> Web Service -> **Deploys**, select the last healthy deployment and click **Rollback to this deploy**. Restore `FRONTEND_ORIGIN` or other env vars if a config change caused the failure.
- **Frontend (Render Static Site):** In Render Dashboard -> Static Site -> **Deploys**, select the last healthy deployment and redeploy/rollback to that commit.
- **Database:** Prefer additive/forward schema fixes. If a destructive issue occurs, restore via Neon PITR/snapshot or `pg_restore` from your pre-deploy `pg_dump`.

---

## 9. Pre-Push Git History Secret Check

Run these commands locally before pushing to confirm no `.env` file or secret was ever committed:

```bash
git log --all --full-history -- "**/.env" "**/.env.*"
git log --all -p -S "npg_" -S "postgresql://" -S "JWT_SECRET=" --stat
```
