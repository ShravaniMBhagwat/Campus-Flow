import crypto from "node:crypto";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { env } from "../config/env.js";
import { signStudentToken } from "../lib/jwt.js";
import { isValidCapNumber, normalizeCapNumber } from "../lib/capNumber.js";
import { getChecklistsForCategory, isCategoryConfirmed } from "../lib/checklists.js";
import { buildFeeSummary } from "../lib/fees.js";
import { prisma } from "../lib/prisma.js";
import { authenticateStudent } from "../middleware/authenticateStudent.js";
import { studentJourneyRateLimiter } from "../middleware/rateLimiters.js";

const router = Router();

const VERIFICATION_FAILED_BODY = {
  error: {
    code: "VERIFICATION_FAILED",
    message:
      "We couldn't match these details. Check your CAP number and the last 4 digits, or ask at the Reception desk.",
  },
};

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;
const DUMMY_LAST4 = "0000";

// Real CAP format is unconfirmed (letters and digits), so validate loosely after normalizing.
const enterSchema = z.object({
  capNumber: z
    .string()
    .transform((val) => normalizeCapNumber(val))
    .refine((val) => isValidCapNumber(val), {
      message: "CAP number must be 6 to 20 letters or digits",
    }),
  mobileLast4: z
    .string()
    .trim()
    .regex(/^\d{4}$/, "Last 4 digits must be exactly 4 digits"),
});

// Generous per-IP failed-only rate limit because students share the campus Wi-Fi IP.
const studentEnterRateLimiter = rateLimit({
  windowMs: env.STUDENT_RATE_LIMIT_WINDOW_MS,
  limit: env.STUDENT_RATE_LIMIT_MAX,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    error: {
      code: "RATE_LIMITED",
      message: "Too many failed verification attempts. Please try again later.",
    },
  },
});

function constantTimeEqual4(a, b) {
  const bufA = Buffer.from(String(a).padStart(4, "0").slice(-4), "utf8");
  const bufB = Buffer.from(String(b).padStart(4, "0").slice(-4), "utf8");
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Find or create the single Journey + 10 JourneyStage rows inside one transaction.
 * Tracking ID is set from the auto-increment Journey id (CF-<year>-<id padded >= 4>)
 * before commit so no temporary sentinel can ever persist if anything rolls back.
 * If simultaneous requests race on admittedStudentId unique constraint (Prisma P2002),
 * re-read the winning row and return it with isNewJourney: false.
 */
async function findOrCreateStudentJourney(student) {
  try {
    return await prisma.$transaction(async (tx) => {
      if (student.failedVerifyCount !== 0 || student.lockedUntil !== null) {
        await tx.admittedStudent.update({
          where: { id: student.id },
          data: { failedVerifyCount: 0, lockedUntil: null },
        });
      }

      const existing = await tx.journey.findUnique({
        where: { admittedStudentId: student.id },
        select: { id: true, trackingId: true },
      });
      if (existing) {
        return { journey: existing, isNewJourney: false };
      }

      const stages = await tx.stage.findMany({
        orderBy: { order: "asc" },
        select: { id: true, order: true },
      });

      const year = new Date().getFullYear();
      const created = await tx.journey.create({
        data: {
          trackingId: `TMP-${crypto.randomUUID()}`,
          admittedStudentId: student.id,
          categoryId: student.categoryId,
          status: "IN_PROGRESS",
        },
        select: { id: true },
      });

      const trackingId = `CF-${year}-${String(created.id).padStart(4, "0")}`;
      const journey = await tx.journey.update({
        where: { id: created.id },
        data: { trackingId },
        select: { id: true, trackingId: true },
      });

      const now = new Date();
      await tx.journeyStage.createMany({
        data: stages.map((stage) => ({
          journeyId: journey.id,
          stageId: stage.id,
          status: stage.order === 1 ? "PENDING" : "LOCKED",
          becamePendingAt: stage.order === 1 ? now : null,
        })),
      });

      return { journey, isNewJourney: true };
    });
  } catch (err) {
    if (err?.code === "P2002") {
      const existing = await prisma.journey.findUniqueOrThrow({
        where: { admittedStudentId: student.id },
        select: { id: true, trackingId: true },
      });
      return { journey: existing, isNewJourney: false };
    }
    throw err;
  }
}

router.post("/enter", studentEnterRateLimiter, async (req, res, next) => {
  const parsed = enterSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Valid CAP number and 4-digit mobile ending are required",
      },
    });
  }

  const { capNumber, mobileLast4 } = parsed.data;

  try {
    const student = await prisma.admittedStudent.findUnique({
      where: { capNumber },
      select: {
        id: true,
        categoryId: true,
        mobile: true,
        failedVerifyCount: true,
        lockedUntil: true,
      },
    });

    if (!student) {
      // Run constant-time compare + non-mutating DB read so unknown CAP timing stays similar.
      constantTimeEqual4(mobileLast4, DUMMY_LAST4);
      await prisma.setting.findUnique({
        where: { key: "coordinatorPhone" },
        select: { key: true },
      });
      return res.status(401).json(VERIFICATION_FAILED_BODY);
    }

    // Trade-off: 5 wrong guesses lock this CAP for 15 minutes (admin unlock is future work).
    // Check lock BEFORE comparing digits so correct digits are still refused while locked.
    const now = new Date();
    if (student.lockedUntil && student.lockedUntil > now) {
      const minutesRemaining = Math.max(
        1,
        Math.ceil((student.lockedUntil.getTime() - now.getTime()) / 60000),
      );
      return res.status(429).json({
        error: {
          code: "LOCKED",
          message: `Too many failed attempts. Please wait ${minutesRemaining} minute(s) before trying again.`,
          minutesRemaining,
        },
      });
    }

    const digitsOnly = String(student.mobile || "").replace(/\D/g, "");
    const storedLast4 = digitsOnly.slice(-4).padStart(4, "0");
    const isMatch = constantTimeEqual4(mobileLast4, storedLast4);

    if (!isMatch) {
      await prisma.$transaction(async (tx) => {
        const updated = await tx.admittedStudent.update({
          where: { id: student.id },
          data: { failedVerifyCount: { increment: 1 } },
          select: { failedVerifyCount: true },
        });

        if (updated.failedVerifyCount >= MAX_FAILED_ATTEMPTS) {
          await tx.admittedStudent.update({
            where: { id: student.id },
            data: {
              failedVerifyCount: 0,
              lockedUntil: new Date(Date.now() + LOCK_DURATION_MS),
            },
          });
        }
      });

      return res.status(401).json(VERIFICATION_FAILED_BODY);
    }

    const { journey, isNewJourney } = await findOrCreateStudentJourney(student);
    const token = signStudentToken({ journeyId: journey.id });

    return res.json({
      token,
      trackingId: journey.trackingId,
      isNewJourney,
    });
  } catch (err) {
    return next(err);
  }
});

router.get(
  "/journey",
  authenticateStudent,
  studentJourneyRateLimiter,
  async (req, res, next) => {
  res.set("Cache-Control", "no-store");

  try {
    const journey = req.student;
    const { admittedStudent } = journey;

    const needsSettingFallback = !admittedStudent.department.coordinatorPhone;
    const [deptLocations, coordinatorSetting, documents] = await Promise.all([
      prisma.stageLocation.findMany({
        where: { departmentId: admittedStudent.departmentId },
        select: { stageId: true, text: true },
      }),
      needsSettingFallback
        ? prisma.setting.findUnique({
            where: { key: "coordinatorPhone" },
            select: { value: true },
          })
        : Promise.resolve(null),
      getChecklistsForCategory(journey.categoryId),
    ]);

    const locationByStageId = new Map(
      deptLocations.map((entry) => [entry.stageId, entry.text]),
    );

    const stages = journey.journeyStages.map((js) => ({
      order: js.stage.order,
      name: js.stage.name,
      status: js.status,
      completedAt: js.completedAt,
      location: js.stage.isDepartmentSpecific
        ? (locationByStageId.get(js.stageId) ?? js.stage.defaultLocation)
        : js.stage.defaultLocation,
      instructions: js.stage.instructions,
    }));

    const currentStageOrder =
      journey.status === "COMPLETED"
        ? null
        : (stages.find((s) => s.status === "PENDING")?.order ?? null);

    const categoryName = journey.category?.name ?? null;
    const categoryConfirmed = isCategoryConfirmed(
      journey.categoryId,
      journey.journeyStages,
    );

    const meritPercent =
      admittedStudent.meritPercent !== null &&
      admittedStudent.meritPercent !== undefined
        ? Number(admittedStudent.meritPercent)
        : null;

    return res.json({
      trackingId: journey.trackingId,
      student: {
        name: admittedStudent.name,
        course: admittedStudent.course,
        departmentName: admittedStudent.department.name,
        categoryName,
        admissionCategory: admittedStudent.admissionCategory ?? null,
        gender: admittedStudent.gender ?? null,
        meritNo: admittedStudent.meritNo ?? null,
        meritPercent,
        admissionRound: admittedStudent.admissionRound ?? null,
      },
      categoryName,
      admissionCategory: admittedStudent.admissionCategory ?? null,
      gender: admittedStudent.gender ?? null,
      meritNo: admittedStudent.meritNo ?? null,
      meritPercent,
      admissionRound: admittedStudent.admissionRound ?? null,
      feeSummary: buildFeeSummary(journey.feeCategory),
      categoryConfirmed,
      documents,
      status: journey.status,
      currentStageOrder,
      stages,
      coordinatorPhone:
        admittedStudent.department.coordinatorPhone ??
        coordinatorSetting?.value ??
        null,
      serverTime: new Date().toISOString(),
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
