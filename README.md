# Campus Flow

Foundation monorepo for the **Campus Flow** college admission tracking system.

## Tech Stack

- **Frontend:** React (Vite), Tailwind CSS v4, React Router (plain ES module JS)
- **Backend:** Node.js, Express, Helmet, CORS, Zod
- **Database:** PostgreSQL on Neon via Prisma ORM v7 (`@prisma/adapter-pg` + `pg`)

## Project Structure

```text
Campus-Flow/
├── backend/    # Express API + Prisma + Zod env validation
└── frontend/   # Vite + React + Tailwind + React Router
```

## Setup

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env` and fill in:
- `DATABASE_URL`: Neon **pooled** connection string (used at runtime)
- `DIRECT_URL`: Neon **direct** connection string (used by Prisma CLI in `prisma.config.js`)
- `FRONTEND_ORIGIN`: `http://localhost:5173`
- `JWT_SECRET`: random secret of at least 32 characters (64-char hex recommended)
- `JWT_EXPIRES_IN`: token lifetime (default `"8h"`)
- `LOGIN_RATE_LIMIT_WINDOW_MS` / `LOGIN_RATE_LIMIT_MAX`: failed login rate limit window and cap per IP (defaults `900000` ms and `20`)

> **Deployment note (Render):** When deploying behind Render's reverse proxy, configure `app.set("trust proxy", 1)` in `backend/src/app.js` at deployment time so `express-rate-limit` reads the real client IP from `X-Forwarded-For` instead of treating the proxy IP as every user. Do not enable this unless running behind a trusted proxy.

Generate the Prisma client:

```bash
npx prisma generate
```

Start the backend dev server:

```bash
npm run dev
```

### 2. Frontend

In a second terminal:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173` in your browser to see the API and database health status.
