import { verifyStudentToken } from "../lib/jwt.js";
import { prisma } from "../lib/prisma.js";

export async function authenticateStudent(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      error: {
        code: "UNAUTHORIZED",
        message: "Authentication required",
      },
    });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({
      error: {
        code: "UNAUTHORIZED",
        message: "Authentication required",
      },
    });
  }

  let payload;
  try {
    payload = verifyStudentToken(token);
  } catch (err) {
    const isExpired = err?.name === "TokenExpiredError";
    return res.status(401).json({
      error: {
        code: isExpired ? "TOKEN_EXPIRED" : "INVALID_TOKEN",
        message: isExpired ? "Token expired" : "Invalid token",
      },
    });
  }

  const journeyId = Number(payload?.sub);
  if (
    payload?.role !== "STUDENT" ||
    !Number.isInteger(journeyId) ||
    journeyId <= 0
  ) {
    return res.status(401).json({
      error: {
        code: "INVALID_TOKEN",
        message: "Invalid token",
      },
    });
  }

  try {
    // Load the journey, safe student fields, and stage timeline once per request.
    const journey = await prisma.journey.findUnique({
      where: { id: journeyId },
      select: {
        trackingId: true,
        status: true,
        categoryId: true,
        category: { select: { name: true } },
        feeCategory: {
          select: {
            id: true,
            code: true,
            name: true,
            academicYear: true,
            tuitionFee: true,
            developmentFee: true,
            otherFee: true,
            insuranceFee: true,
            note: true,
          },
        },
        admittedStudent: {
          select: {
            name: true,
            course: true,
            admissionCategory: true,
            gender: true,
            meritNo: true,
            meritPercent: true,
            admissionRound: true,
            departmentId: true,
            department: {
              select: {
                name: true,
                coordinatorPhone: true,
              },
            },
          },
        },
        journeyStages: {
          orderBy: { stage: { order: "asc" } },
          select: {
            stageId: true,
            status: true,
            completedAt: true,
            stage: {
              select: {
                order: true,
                name: true,
                defaultLocation: true,
                instructions: true,
                isDepartmentSpecific: true,
              },
            },
          },
        },
      },
    });

    if (!journey) {
      return res.status(401).json({
        error: {
          code: "UNAUTHORIZED",
          message: "Journey not found",
        },
      });
    }

    req.student = journey;
    return next();
  } catch (err) {
    return next(err);
  }
}
