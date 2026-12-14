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
