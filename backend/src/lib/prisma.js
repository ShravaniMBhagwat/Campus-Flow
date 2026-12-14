import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { env } from "../config/env.js";

const adapter = new PrismaPg({
  connectionString: env.DATABASE_URL,
});

// Reuse one client across `--watch` reloads in development to avoid exhausting pool connections.
const globalForPrisma = globalThis;

export const prisma =
  globalForPrisma.__prisma ??
  new PrismaClient({
    adapter,
    omit: {
      user: {
        passwordHash: true,
      },
    },
  });

if (env.NODE_ENV !== "production") {
  globalForPrisma.__prisma = prisma;
}
