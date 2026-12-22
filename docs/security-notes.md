# Security Notes

## 1. `npm audit` Findings (Backend & Frontend)

- **Frontend (`frontend/`):** `0` vulnerabilities.
- **Backend (`backend/`):** `5` high-severity findings (none in runtime HTTP, auth, bcrypt, JWT, or upload parsing packages; `zod` and `prisma` were intentionally left untouched):

| Package | Installed | Fixed / Suggested | Direct / Transitive | Affected in Campus Flow? | Safest Upgrade Path |
| --- | --- | --- | --- | --- | --- |
| `effect` | `3.20.0` | `prisma@6.19.3` (downgrade) | Transitive via `@prisma/config@7.10.1` -> `prisma@7.10.1` | **No.** Dev-only migration CLI (`prisma`), never imported at runtime; we do not use `Effect` `Schema.TemplateLiteral`. | Keep `prisma@7.10.1`; upgrade `@prisma/config` / `prisma` once Prisma publishes a 7.x patch pulling `effect > 3.22.0`. |
| `mysql2` | `3.24.4` | `> 3.24.6` (or `prisma@6.19.3`) | Transitive via `prisma@7.10.1` | **No.** Campus Flow uses PostgreSQL (`@prisma/adapter-pg` + `pg`), never MySQL; `prisma` CLI is migration-only. | Wait for Prisma 7.x patch or override; do **not** downgrade to `prisma@6.19.3`. |
| `@prisma/config` | `7.10.1` | `prisma@6.19.3` | Transitive via `prisma@7.10.1` | **No.** Migration/seed CLI only. | Keep `7.10.1` until patched in 7.x. |
| `prisma` | `7.10.1` | `prisma@6.19.3` (breaking) | Direct devDependency | **No.** Not loaded by Express server at runtime. | Keep `7.10.1`; never use `--force` downgrade. |
| `zod` | `3.25.76` | `>= 4.6.6` (`4.6.7`, major v4) | Direct dependency | **Minimal / No.** Advisory (`GHSA-mrhx-c7xc-m3w5`) targets memory exhaustion on oversized nested constrained collections; our payloads are bounded by `express.json({ limit: "256kb" })` and Multer `5 MB` / `5,000` row limits with flat schemas. | Upgrade to `zod@^4.6.7` in a dedicated PR after updating any v3 -> v4 schema syntax (`z.string().email()` / `preprocess`). |

---

## 2. Rate Limit Calculations (15-Minute Window)

Unauthenticated entry/login endpoints stay IP-keyed (`skipSuccessfulRequests: true`) because college staff and students share campus Wi-Fi NAT IPs, while authenticated routes are keyed **after authentication** by `journey:<id>` or `user:<id>` so users sharing one IP never throttle one another:

- **`POST /api/auth/login`** (IP, failed attempts only): `20` per 15 min (`LOGIN_RATE_LIMIT_MAX`).
- **`POST /api/student/enter`** (IP, failed attempts only): raised from `100` to `300` per 15 min (`STUDENT_RATE_LIMIT_MAX`), paired with per-CAP `5`-attempt 15-min lockout (`AdmittedStudent.lockedUntil`).
- **`GET /api/student/journey`** (`journey:${req.student.id}`): `useStudentJourney` polls at `15s ± 3s` (worst case `75` req / 15 min / tab). For 3 tabs + visibility refreshes (~`240` req / 15 min), 3x headroom -> **`750`** (`STUDENT_JOURNEY_RATE_LIMIT_MAX`).
- **`/api/staff/*`** (`staff:${req.user.id}`): `useStaffQueue` polls queue + open detail at `15s ± 3s` (`150` req / 15 min / tab). For 2 open tabs + ~100 stage actions (~`400` req / 15 min), 3x headroom -> **`1200`** (`STAFF_RATE_LIMIT_MAX`).
- **`/api/admin/*`** except import (`admin:${req.user.id}`): `useAdminPolling` polls every `30s` (`30` cycles / 15 min across Overview, Students, Activity, Staff, Settings = ~`360` poll req + ~`80` edits/filters across 4 open tabs = ~`440` req / 15 min), >=3x headroom -> **`1500`** (`ADMIN_RATE_LIMIT_MAX`).
- **`/api/admin/students/import*`** (`admin-import:${req.user.id}`): manual 5 MB `.csv`/`.xlsx` dry-run + confirm uploads (~`15` / 15 min), 4x headroom -> **`60`** (`ADMIN_IMPORT_RATE_LIMIT_MAX`).

---

## 3. Safely Reordering Unconfirmed Stages (5–7) Later

All foreign keys (`JourneyStage.stageId`, `StaffStage.stageId`, `StageLocation.stageId`, `ActivityLog.stageId`) reference `Stage.id` (surrogate PK), **not** `Stage.order`.

To change the order of Stages 5–7 safely before admission starts:
1. Run a single database transaction (or a one-time Prisma migration) that temporarily shifts the target `Stage.order` values to negative numbers (`-5`, `-6`, `-7`) to satisfy the `@unique` index on `Stage.order`, then assigns the new positive sequence (`5`, `6`, `7`).
2. Update any `stage.order` ordering/labels in `frontend/src/data/stages.js` if displayed as static hints (backend `/api/staff/stages`, `/api/admin/stages`, and `/api/student/journey` read `order` directly from the database).
3. If any student journeys are already `IN_PROGRESS` when reordering happens, inspect `JourneyStage` statuses for stages `5..7` first so no `COMPLETED` stage sits after a `PENDING` or `LOCKED` stage.
