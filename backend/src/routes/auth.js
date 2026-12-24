import bcrypt from "bcrypt";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { env } from "../config/env.js";
import { signAuthToken } from "../lib/jwt.js";
import { prisma } from "../lib/prisma.js";
import { authenticate, formatAuthUser } from "../middleware/authenticate.js";

const router = Router();

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

// Pre-computed dummy hash keeps response timing uniform when an email does not exist.
const DUMMY_HASH = await bcrypt.hash("dummy-timing-guard-value", 10);

// Rate limit is per IP. We count ONLY failed login attempts (skipSuccessfulRequests: true)
// because all college staff log in from the same campus Wi-Fi (shared public IP), so
// successful logins by colleagues must not lock each other out.
const loginRateLimiter = rateLimit({
  windowMs: env.LOGIN_RATE_LIMIT_WINDOW_MS,
  limit: env.LOGIN_RATE_LIMIT_MAX,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    error: {
      code: "RATE_LIMITED",
      message: "Too many failed login attempts. Please try again later.",
    },
  },
});

// Logout is handled client-side by discarding the Bearer token.
router.post("/login", loginRateLimiter, async (req, res, next) => {
  const parsed = loginSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Valid email and password are required",
      },
    });
  }

  const { email, password } = parsed.data;

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      omit: { passwordHash: false },
      include: {
        staffStages: {
          select: { stageId: true },
        },
      },
    });

    const passwordMatches = await bcrypt.compare(
      password,
      user ? user.passwordHash : DUMMY_HASH,
    );

    if (!user || !passwordMatches || !user.isActive) {
      return res.status(401).json({
        error: {
          code: "INVALID_CREDENTIALS",
          message: "Invalid email or password",
        },
      });
    }

    const token = signAuthToken({
      id: user.id,
      role: user.role,
      tokenVersion: user.tokenVersion,
    });

    return res.json({
      token,
      user: formatAuthUser(user),
    });
  } catch (err) {
    return next(err);
  }
});

router.get("/me", authenticate, (req, res) => {
  res.json({ user: req.user });
});

export default router;
