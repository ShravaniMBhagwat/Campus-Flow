import { rateLimit } from "express-rate-limit";
import { env } from "../config/env.js";

const WINDOW_15_MIN = 15 * 60 * 1000;

function createIdentityLimiter({ limit, prefix, message }) {
  return rateLimit({
    windowMs: WINDOW_15_MIN,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (req) => {
      if (prefix === "journey" && req.student?.id) {
        return `journey:${req.student.id}`;
      }
      if (req.user?.id) {
        return `${prefix}:${req.user.id}`;
      }
      return `${prefix}:anonymous`;
    },
    message: {
      error: {
        code: "RATE_LIMITED",
        message,
      },
    },
  });
}

// Counts based on real frontend polling + user interactions per 15 min, scaled >= 3x:
// - Student journey: 15s±3s poll (75/tab) * ~3 tabs + refreshes = ~240/15m -> 750 (>=3x)
export const studentJourneyRateLimiter = createIdentityLimiter({
  limit: env.STUDENT_JOURNEY_RATE_LIMIT_MAX,
  prefix: "journey",
  message: "Too many journey refresh requests. Please wait a moment.",
});

// - Staff routes: 15s±3s queue + detail polls (150/tab) * ~2 tabs + ~100 actions = ~400/15m -> 1200 (3x)
export const staffRateLimiter = createIdentityLimiter({
  limit: env.STAFF_RATE_LIMIT_MAX,
  prefix: "staff",
  message: "Too many staff requests. Please wait a moment.",
});

// - Admin routes: 30s polls across Overview/Students/Activity/Staff/Settings (~440/15m across 4 tabs) -> 1500 (>=3x)
export const adminRateLimiter = createIdentityLimiter({
  limit: env.ADMIN_RATE_LIMIT_MAX,
  prefix: "admin",
  message: "Too many administrator requests. Please wait a moment.",
});

// - Admin import (5 MB file parsing): ~15 preview/confirm uploads/15m -> 60 (>=4x)
export const adminImportRateLimiter = createIdentityLimiter({
  limit: env.ADMIN_IMPORT_RATE_LIMIT_MAX,
  prefix: "admin-import",
  message: "Too many import requests. Please wait before uploading again.",
});
