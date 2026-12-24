import "dotenv/config";
import { z } from "zod";

const WEAK_SECRET_SUBSTRINGS = [
  "replace-with",
  "changeme",
  "secret",
  "password",
  "default",
  "example",
  "12345678",
];

function isStrongJwtSecret(secret) {
  const lower = secret.toLowerCase();
  if (WEAK_SECRET_SUBSTRINGS.some((word) => lower.includes(word))) {
    return false;
  }
  const uniqueChars = new Set(secret).size;
  return uniqueChars >= 12;
}

const envSchema = z.object({
  PORT: z.preprocess(
    (val) => (val === undefined || val === "" ? undefined : Number(val)),
    z
      .number({
        required_error: "PORT is required",
        invalid_type_error: "PORT must be a valid number",
      })
      .int()
      .min(1)
      .max(65535),
  ),
  NODE_ENV: z.enum(["development", "test", "production"]),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  DIRECT_URL: z.string().min(1, "DIRECT_URL is required"),
  FRONTEND_ORIGIN: z
    .string()
    .url("FRONTEND_ORIGIN must be a valid URL")
    .transform((url) => new URL(url).origin),
  JWT_SECRET: z
    .string({ required_error: "JWT_SECRET is required" })
    .min(32, "JWT_SECRET must be at least 32 characters")
    .refine(isStrongJwtSecret, {
      message:
        "JWT_SECRET is too weak or uses a placeholder; use a random 32+ character secret",
    }),
  JWT_EXPIRES_IN: z.string().min(1).default("8h"),
  LOGIN_RATE_LIMIT_WINDOW_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(15 * 60 * 1000),
  LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
  STUDENT_JWT_EXPIRES_IN: z.string().min(1).default("12h"),
  STUDENT_RATE_LIMIT_WINDOW_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(15 * 60 * 1000),
  STUDENT_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),
  STUDENT_JOURNEY_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(750),
  STAFF_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(1200),
  ADMIN_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(1500),
  ADMIN_IMPORT_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(60),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `  - ${issue.path.join(".") || "env"}: ${issue.message}`)
    .join("\n");

  console.error(`Invalid environment variables:\n${details}`);
  process.exit(1);
}

export const env = parsed.data;
