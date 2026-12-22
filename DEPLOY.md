# Deployment Guide (Campus Flow)

## 1. Required Backend Environment Variables

Set these in Render (or your production host) — startup fails fast if any required variable is missing or `JWT_SECRET` is weak/placeholder:

- `NODE_ENV=production`
- `PORT=5000` (or platform-assigned port)
- `DATABASE_URL` — Neon **pooled** connection string ending with `?sslmode=verify-full`
- `DIRECT_URL` — Neon **direct** connection string ending with `?sslmode=verify-full`
- `FRONTEND_ORIGIN` — exact deployed frontend origin (`https://...`, no trailing slash)
- `JWT_SECRET` — random 32+ character hex/secret (`openssl rand -hex 32`)
- Optional overrides: `JWT_EXPIRES_IN=8h`, `STUDENT_JWT_EXPIRES_IN=12h`, `LOGIN_RATE_LIMIT_MAX=20`, `STUDENT_RATE_LIMIT_MAX=300`, `STUDENT_JOURNEY_RATE_LIMIT_MAX=750`, `STAFF_RATE_LIMIT_MAX=1200`, `ADMIN_RATE_LIMIT_MAX=1500`, `ADMIN_IMPORT_RATE_LIMIT_MAX=60`

## 2. Proxy & Client IP Verification (`trust proxy`)

- In production (`NODE_ENV=production`), `backend/src/app.js` sets `app.set("trust proxy", 1)`.
- **Action required right after deploying on Render:** Trigger a failed `/api/auth/login` or inspect the `X-Forwarded-For` / client IP behavior on Render to verify that Render sits as **1** reverse-proxy hop in front of Express and that `express-rate-limit` is bucketing by real client IP rather than Render's internal proxy IP.

## 3. Production Database Migration & Seeding

1. Apply migrations using `DIRECT_URL`:
   ```bash
   npx prisma migrate deploy
   ```
2. Run the seed in production mode with strong, distinct credentials (>= 12 chars with uppercase, lowercase, and a digit; **do not** set `SEED_DUMMY_STUDENTS=true` in production unless testing):
   ```bash
   NODE_ENV=production SEED_ADMIN_EMAIL="admin@college.edu" SEED_ADMIN_PASSWORD="..." SEED_STAFF_PASSWORD="..." node prisma/seed.js --prod
   ```
- Re-running `seed.js` **never overwrites** admin-edited departments, stages, locations, settings, users, active flags, documents, or removed checklist links.
- `--reset-checklists` is **refused** in production (`NODE_ENV=production` or `--prod`).

## 4. Pre-Push Git History Secret Check

Run these commands locally before pushing to confirm no `.env` file or secret was ever committed:

```bash
git log --all --full-history -- "**/.env" "**/.env.*"
git log --all -p -S "npg_" -S "postgresql://" -S "JWT_SECRET=" --stat
```
