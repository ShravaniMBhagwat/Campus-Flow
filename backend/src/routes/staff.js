import crypto from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import {
  getChecklistsForCategory,
  isCategoryConfirmed,
  sortCategoriesOpenFirst,
} from "../lib/checklists.js";
import { buildFeeSummary, formatFeeCategoryOption } from "../lib/fees.js";
import { authenticate } from "../middleware/authenticate.js";
import { staffRateLimiter } from "../middleware/rateLimiters.js";
import { requireRole } from "../middleware/requireRole.js";
import { requireStageAccess } from "../middleware/requireStageAccess.js";

const router = Router();

// Never cache operational student/queue responses on shared counter browsers.
router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
router.use(authenticate, staffRateLimiter);

class HttpError extends Error {
  constructor(statusCode, code, message) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

function sendError(res, status, code, message) {
  return res.status(status).json({
    error: { code, message },
  });
}

const listQuerySchema = z.object({
  tab: z.enum(["waiting", "completed"]).default("waiting"),
  search: z.string().optional().default(""),
  departmentId: z.preprocess(
    (val) => (val === undefined || val === "" ? undefined : val),
    z.coerce.number().int().positive().optional(),
  ),
  sort: z.enum(["oldest", "newest", "trackingId"]).optional(),
  page: z.preprocess(
    (val) => (val === undefined || val === "" ? 1 : val),
    z.coerce.number().int().min(1),
  ),
  pageSize: z.preprocess(
    (val) => (val === undefined || val === "" ? 10 : val),
    z.coerce.number().int().min(1).max(50),
  ),
});

const referenceRegex = /^[A-Za-z0-9/._-]+$/;

const categoryPatchSchema = z.object({
  categoryId: z.coerce.number().int().positive(),
});

const feeCategoryPatchSchema = z.object({
  feeCategoryId: z.coerce.number().int().positive(),
});

const documentSubmissionSchema = z.object({
  categoryId: z.coerce.number().int().positive(),
  items: z
    .array(
      z.object({
        documentId: z.coerce.number().int().positive(),
        submitted: z.boolean(),
        copyType: z.enum(["ORIGINAL", "XEROX"]).nullable().optional(),
      }),
    )
    .min(1),
});

function formatDocumentSubmission(submission, student) {
  if (!submission) return null;
  const items = (submission.items || []).map((item) => ({
    documentId: item.documentItemId,
    documentName: item.documentName,
    sortOrder: item.sortOrder,
    submitted: Boolean(item.submitted),
    copyType: item.submitted ? item.copyType : null,
  }));
  return {
    id: submission.id,
    candidateName: student?.name ?? null,
    applicationId: student?.capNumber ?? null,
    departmentName: student?.department?.name ?? null,
    categoryId: submission.categoryId ?? null,
    categoryName: submission.categoryName ?? null,
    submittedAt: submission.submittedAt,
    submittedByName: submission.submittedBy?.name ?? null,
    submittedCount: items.filter((it) => it.submitted).length,
    totalCount: items.length,
    locked: true,
    items,
  };
}

// 1. Assigned stages for the authenticated staff member
router.get("/stages", requireRole("STAFF"), async (req, res, next) => {
  try {
    const assignments = await prisma.staffStage.findMany({
      where: { userId: req.user.id },
      orderBy: { stage: { order: "asc" } },
      select: {
        stage: {
          select: {
            id: true,
            order: true,
            name: true,
            requiresReference: true,
            referenceLabel: true,
          },
        },
      },
    });

    return res.json({
      stages: assignments.map((entry) => entry.stage),
    });
  } catch (err) {
    return next(err);
  }
});

// 1b. List departments ordered alphabetically for queue filtering
router.get(
  "/departments",
  requireRole("STAFF"),
  async (req, res, next) => {
    try {
      const departments = await prisma.department.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      });
      return res.json({ departments });
    } catch (err) {
      return next(err);
    }
  },
);

// 2. Paginated waiting / completed queue for an assigned stage (no PII in list)
router.get(
  "/stages/:stageId/students",
  requireStageAccess("stageId"),
  async (req, res, next) => {
    const parsed = listQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return sendError(res, 400, "INVALID_QUERY", "Invalid queue filter or pagination parameters");
    }

    const stageId = Number(req.params.stageId);
    const { tab, search, departmentId, sort, page, pageSize } = parsed.data;
    const trimmedSearch = search.trim();
    const targetStatus = tab === "waiting" ? "PENDING" : "COMPLETED";
    const resolvedSort = sort || (tab === "waiting" ? "oldest" : "newest");

    const journeyFilter = {};
    if (departmentId) {
      journeyFilter.admittedStudent = { departmentId };
    }
    if (trimmedSearch) {
      // Search matches Tracking ID only so CAP numbers and mobile numbers cannot be probed from lists.
      journeyFilter.trackingId = { contains: trimmedSearch, mode: "insensitive" };
    }

    const listWhere = {
      stageId,
      status: targetStatus,
      ...(Object.keys(journeyFilter).length > 0 ? { journey: journeyFilter } : {}),
    };

    // Always append { id: "asc" } as a deterministic tie-breaker so pagination never skips/repeats rows.
    let orderBy;
    if (resolvedSort === "trackingId") {
      orderBy = [{ journey: { trackingId: "asc" } }, { id: "asc" }];
    } else if (tab === "waiting") {
      const dir = resolvedSort === "newest" ? "desc" : "asc";
      orderBy = [{ becamePendingAt: dir }, { id: "asc" }];
    } else {
      const dir = resolvedSort === "oldest" ? "asc" : "desc";
      orderBy = [{ completedAt: dir }, { id: "asc" }];
    }

    try {
      const [items, total, waitingCount, completedCount] = await Promise.all([
        prisma.journeyStage.findMany({
          where: listWhere,
          orderBy,
          skip: (page - 1) * pageSize,
          take: pageSize,
          select: {
            status: true,
            becamePendingAt: true,
            completedAt: true,
            journey: {
              select: {
                trackingId: true,
                admittedStudent: {
                  select: {
                    name: true,
                    department: { select: { name: true } },
                  },
                },
              },
            },
          },
        }),
        prisma.journeyStage.count({ where: listWhere }),
        prisma.journeyStage.count({ where: { stageId, status: "PENDING" } }),
        prisma.journeyStage.count({ where: { stageId, status: "COMPLETED" } }),
      ]);

      const rows = items.map((item) => {
        const base = {
          trackingId: item.journey.trackingId,
          studentName: item.journey.admittedStudent.name,
          departmentName: item.journey.admittedStudent.department.name,
          status: item.status,
        };
        if (tab === "waiting") {
          return { ...base, waitingSince: item.becamePendingAt };
        }
        return { ...base, completedAt: item.completedAt };
      });

      return res.json({
        rows,
        total,
        counts: {
          waiting: waitingCount,
          completed: completedCount,
        },
      });
    } catch (err) {
      return next(err);
    }
  },
);

// 3. Full student detail + timeline + history (scoped to journeys reaching staff's stage)
router.get(
  "/journeys/:trackingId",
  requireRole("STAFF"),
  async (req, res, next) => {
    const trackingId = String(req.params.trackingId || "").trim().toUpperCase();
    if (!trackingId) {
      return sendError(res, 400, "INVALID_TRACKING_ID", "Valid tracking ID is required");
    }

    try {
      const journey = await prisma.journey.findUnique({
        where: { trackingId },
        select: {
          trackingId: true,
          status: true,
          category: { select: { id: true, name: true } },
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
              capNumber: true,
              admissionRound: true,
              admissionCategory: true,
              meritNo: true,
              meritPercent: true,
              gender: true,
              technical: true,
              deptCode: true,
              mobile: true,
              email: true,
              department: { select: { id: true, name: true } },
            },
          },
          journeyStages: {
            orderBy: { stage: { order: "asc" } },
            select: {
              stageId: true,
              status: true,
              completedAt: true,
              referenceNumber: true,
              completedBy: { select: { name: true } },
              stage: { select: { order: true, name: true } },
            },
          },
          activityLogs: {
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            select: {
              createdAt: true,
              action: true,
              previousValue: true,
              newValue: true,
              reason: true,
              referenceNumber: true,
              correctionEventId: true,
              stage: { select: { order: true } },
              performedBy: { select: { name: true } },
            },
          },
          documentSubmission: {
            select: {
              id: true,
              categoryId: true,
              categoryName: true,
              submittedAt: true,
              submittedBy: { select: { name: true } },
              items: {
                orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
                select: {
                  documentItemId: true,
                  documentName: true,
                  sortOrder: true,
                  submitted: true,
                  copyType: true,
                },
              },
            },
          },
        },
      });

      if (!journey) {
        return sendError(res, 404, "JOURNEY_NOT_FOUND", "Journey not found");
      }

      const assignedIds = req.user.stageIds || [];
      const hasAccess = journey.journeyStages.some(
        (js) =>
          assignedIds.includes(js.stageId) &&
          (js.status === "PENDING" || js.status === "COMPLETED"),
      );

      if (!hasAccess) {
        return sendError(
          res,
          403,
          "NOT_ASSIGNED",
          "You can only inspect journeys that have reached your assigned stage",
        );
      }

      const categoryId = journey.category?.id ?? null;
      const categoryName = journey.category?.name ?? null;
      const categoryConfirmed = isCategoryConfirmed(
        categoryId,
        journey.journeyStages,
      );
      const isStage3Staff = journey.journeyStages.some(
        (js) => js.stage.order === 3 && assignedIds.includes(js.stageId),
      );
      const [documents, admissionDocuments] = await Promise.all([
        getChecklistsForCategory(categoryId),
        isStage3Staff
          ? prisma.documentItem.findMany({
              where: { kind: "ADMISSION", isActive: true },
              orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
              select: {
                id: true,
                name: true,
                sortOrder: true,
                isConditional: true,
                note: true,
              },
            })
          : Promise.resolve(undefined),
      ]);

      return res.json({
        trackingId: journey.trackingId,
        name: journey.admittedStudent.name,
        course: journey.admittedStudent.course,
        department: journey.admittedStudent.department.name,
        category: categoryName,
        categoryName,
        categoryConfirmed,
        admissionCategory: journey.admittedStudent.admissionCategory ?? null,
        meritNo: journey.admittedStudent.meritNo ?? null,
        meritPercent:
          journey.admittedStudent.meritPercent !== null &&
          journey.admittedStudent.meritPercent !== undefined
            ? Number(journey.admittedStudent.meritPercent)
            : null,
        gender: journey.admittedStudent.gender ?? null,
        technical: journey.admittedStudent.technical ?? null,
        deptCode: journey.admittedStudent.deptCode ?? null,
        feeCategoryId: journey.feeCategory?.id ?? null,
        feeCategoryName: journey.feeCategory?.name ?? null,
        feeSummary: buildFeeSummary(journey.feeCategory),
        documents,
        ...(admissionDocuments !== undefined ? { admissionDocuments } : {}),
        documentSubmission: formatDocumentSubmission(
          journey.documentSubmission,
          journey.admittedStudent,
        ),
        capNumber: journey.admittedStudent.capNumber,
        admissionRound: journey.admittedStudent.admissionRound,
        mobile: journey.admittedStudent.mobile,
        email: journey.admittedStudent.email,
        status: journey.status,
        stages: journey.journeyStages.map((js) => ({
          order: js.stage.order,
          name: js.stage.name,
          status: js.status,
          completedAt: js.completedAt,
          completedByName: js.completedBy?.name ?? null,
          referenceNumber: js.referenceNumber,
        })),
        history: journey.activityLogs.map((log) => ({
          time: log.createdAt,
          staffName: log.performedBy.name,
          action: log.action,
          stageOrder: log.stage?.order ?? null,
          previousValue: log.previousValue,
          newValue: log.newValue,
          reason: log.reason,
          referenceNumber: log.referenceNumber,
          correctionEventId: log.correctionEventId,
        })),
      });
    } catch (err) {
      return next(err);
    }
  },
);

// 4. Complete an active PENDING stage atomically and unlock the next stage
router.post(
  "/journeys/:trackingId/stages/:stageId/complete",
  requireStageAccess("stageId"),
  async (req, res, next) => {
    const trackingId = String(req.params.trackingId || "").trim().toUpperCase();
    const stageId = Number(req.params.stageId);

    try {
      const [stage, journey] = await Promise.all([
        prisma.stage.findUnique({
          where: { id: stageId },
          select: { id: true, order: true, name: true, requiresReference: true },
        }),
        prisma.journey.findUnique({
          where: { trackingId },
          select: { id: true, trackingId: true },
        }),
      ]);

      if (!stage) {
        return sendError(res, 404, "STAGE_NOT_FOUND", "Stage not found");
      }
      if (!journey) {
        return sendError(res, 404, "JOURNEY_NOT_FOUND", "Journey not found");
      }

      let cleanReference = null;
      if (stage.requiresReference) {
        const rawRef = req.body?.referenceNumber;
        if (typeof rawRef !== "string" || rawRef.trim().length === 0) {
          return sendError(
            res,
            400,
            "REFERENCE_REQUIRED",
            "Reference number is required for this stage",
          );
        }
        const trimmedRef = rawRef.trim();
        if (
          trimmedRef.length < 3 ||
          trimmedRef.length > 40 ||
          !referenceRegex.test(trimmedRef)
        ) {
          return sendError(
            res,
            400,
            "REFERENCE_INVALID",
            "Reference number must be 3 to 40 characters using letters, digits, /, ., _, or -",
          );
        }
        cleanReference = trimmedRef;
      }

      const result = await prisma.$transaction(async (tx) => {
        if (stage.order === 7) {
          const currentJourney = await tx.journey.findUnique({
            where: { id: journey.id },
            select: { feeCategoryId: true },
          });
          if (!currentJourney?.feeCategoryId) {
            throw new HttpError(
              400,
              "FEE_CATEGORY_REQUIRED",
              "Select and save a Fee Category before completing Stage 7",
            );
          }
        }

        if (stage.order > 1) {
          const prevStage = await tx.journeyStage.findFirst({
            where: {
              journeyId: journey.id,
              stage: { order: stage.order - 1 },
            },
            select: { status: true },
          });

          if (!prevStage || prevStage.status !== "COMPLETED") {
            throw new HttpError(
              409,
              "PREVIOUS_STAGE_INCOMPLETE",
              "Previous stage must be completed before completing this stage",
            );
          }
        }

        const now = new Date();
        // Atomic compare-and-set ensures two concurrent completions can never both succeed.
        const updated = await tx.journeyStage.updateMany({
          where: {
            journeyId: journey.id,
            stageId: stage.id,
            status: "PENDING",
          },
          data: {
            status: "COMPLETED",
            completedById: req.user.id,
            completedAt: now,
            referenceNumber: cleanReference,
          },
        });

        if (updated.count === 0) {
          throw new HttpError(
            409,
            "STAGE_NOT_PENDING",
            "This stage is no longer pending completion",
          );
        }

        await tx.journeyStage.updateMany({
          where: {
            journeyId: journey.id,
            stage: { order: stage.order + 1 },
            status: "LOCKED",
          },
          data: {
            status: "PENDING",
            becamePendingAt: now,
          },
        });

        const remainingIncomplete = await tx.journeyStage.count({
          where: {
            journeyId: journey.id,
            status: { not: "COMPLETED" },
          },
        });

        const journeyCompleted = remainingIncomplete === 0;
        if (journeyCompleted) {
          await tx.journey.update({
            where: { id: journey.id },
            data: { status: "COMPLETED", completedAt: now },
          });
        }

        await tx.activityLog.create({
          data: {
            journeyId: journey.id,
            stageId: stage.id,
            action: "STAGE_COMPLETED",
            previousValue: "PENDING",
            newValue: "COMPLETED",
            referenceNumber: cleanReference,
            performedById: req.user.id,
          },
        });

        return {
          trackingId: journey.trackingId,
          stageOrder: stage.order,
          status: "COMPLETED",
          referenceNumber: cleanReference,
          journeyCompleted,
        };
      });

      return res.json(result);
    } catch (err) {
      return next(err);
    }
  },
);

// 5. Correct a completed stage and cascade locks to all later stages
router.post(
  "/journeys/:trackingId/stages/:stageId/correct",
  requireStageAccess("stageId"),
  async (req, res, next) => {
    const trackingId = String(req.params.trackingId || "").trim().toUpperCase();
    const stageId = Number(req.params.stageId);
    const rawReason = req.body?.reason;

    if (typeof rawReason !== "string") {
      return sendError(
        res,
        400,
        "REASON_INVALID",
        "Correction reason must be 10 to 500 characters",
      );
    }
    const reason = rawReason.trim();
    if (reason.length < 10 || reason.length > 500) {
      return sendError(
        res,
        400,
        "REASON_INVALID",
        "Correction reason must be 10 to 500 characters",
      );
    }

    try {
      const result = await prisma.$transaction(async (tx) => {
        const journey = await tx.journey.findUnique({
          where: { trackingId },
          select: {
            id: true,
            status: true,
            journeyStages: {
              orderBy: { stage: { order: "asc" } },
              select: {
                id: true,
                stageId: true,
                status: true,
                stage: { select: { order: true } },
              },
            },
          },
        });

        if (!journey) {
          throw new HttpError(404, "JOURNEY_NOT_FOUND", "Journey not found");
        }

        const targetJs = journey.journeyStages.find(
          (js) => js.stageId === stageId,
        );
        if (!targetJs) {
          throw new HttpError(404, "STAGE_NOT_FOUND", "Stage not found");
        }

        const now = new Date();
        // Atomic compare-and-set prevents racing double-corrections from logging duplicate events.
        const targetUpdated = await tx.journeyStage.updateMany({
          where: { id: targetJs.id, status: "COMPLETED" },
          data: {
            status: "PENDING",
            completedById: null,
            completedAt: null,
            referenceNumber: null,
            becamePendingAt: now,
          },
        });

        if (targetUpdated.count === 0) {
          throw new HttpError(
            409,
            "STAGE_NOT_COMPLETED",
            "Only a completed stage can be corrected",
          );
        }

        const laterStages = journey.journeyStages.filter(
          (js) => js.stage.order > targetJs.stage.order,
        );
        const changedLaterStages = laterStages.filter(
          (js) => js.status !== "LOCKED",
        );

        if (laterStages.length > 0) {
          await tx.journeyStage.updateMany({
            where: {
              id: { in: laterStages.map((js) => js.id) },
            },
            data: {
              status: "LOCKED",
              completedById: null,
              completedAt: null,
              referenceNumber: null,
              becamePendingAt: null,
            },
          });
        }

        if (journey.status === "COMPLETED") {
          await tx.journey.update({
            where: { id: journey.id },
            data: { status: "IN_PROGRESS", completedAt: null },
          });
        }

        const correctionEventId = crypto.randomUUID();
        const logsToCreate = [
          {
            journeyId: journey.id,
            stageId: targetJs.stageId,
            action: "STAGE_RESET",
            previousValue: "COMPLETED",
            newValue: "PENDING",
            reason,
            correctionEventId,
            performedById: req.user.id,
          },
          ...changedLaterStages.map((later) => ({
            journeyId: journey.id,
            stageId: later.stageId,
            action: "STAGE_RESET",
            previousValue: later.status,
            newValue: "LOCKED",
            reason,
            correctionEventId,
            performedById: req.user.id,
          })),
        ];

        await tx.activityLog.createMany({ data: logsToCreate });

        return {
          correctionEventId,
          resetStage: targetJs.stage.order,
          lockedStageOrders: laterStages.map((s) => s.stage.order),
        };
      });

      return res.json(result);
    } catch (err) {
      return next(err);
    }
  },
);

// 6a. List available admission categories
router.get(
  "/categories",
  requireRole("STAFF"),
  async (req, res, next) => {
    try {
      const categories = await prisma.admissionCategory.findMany({
        where: { isActive: true },
        orderBy: { id: "asc" },
        select: { id: true, name: true },
      });
      return res.json({ categories: sortCategoriesOpenFirst(categories) });
    } catch (err) {
      return next(err);
    }
  },
);

// 6b. Confirm or update category (Reception step 1 or Original Documents step 3 only)
router.patch(
  "/journeys/:trackingId/category",
  requireRole("STAFF"),
  async (req, res, next) => {
    const parsed = categoryPatchSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return sendError(
        res,
        400,
        "VALIDATION_ERROR",
        "Valid numeric categoryId is required",
      );
    }

    const trackingId = String(req.params.trackingId || "").trim().toUpperCase();
    const { categoryId } = parsed.data;

    try {
      const allowedAssignment = await prisma.staffStage.findFirst({
        where: {
          userId: req.user.id,
          stage: { order: { in: [1, 3] } },
        },
        select: { stageId: true },
      });

      if (!allowedAssignment) {
        return sendError(
          res,
          403,
          "NOT_ASSIGNED",
          "Only staff assigned to Step 1 or Step 3 can update admission category",
        );
      }

      const [journey, nextCategory] = await Promise.all([
        prisma.journey.findUnique({
          where: { trackingId },
          select: {
            id: true,
            trackingId: true,
            status: true,
            categoryId: true,
            category: { select: { name: true } },
          },
        }),
        prisma.admissionCategory.findUnique({
          where: { id: categoryId },
          select: { id: true, name: true, isActive: true },
        }),
      ]);

      if (!journey) {
        return sendError(res, 404, "JOURNEY_NOT_FOUND", "Journey not found");
      }
      if (journey.status !== "IN_PROGRESS") {
        return sendError(
          res,
          409,
          "JOURNEY_NOT_IN_PROGRESS",
          "Category can only be changed while the journey is in progress",
        );
      }
      if (!nextCategory) {
        return sendError(
          res,
          404,
          "CATEGORY_NOT_FOUND",
          "Admission category not found",
        );
      }
      if (!nextCategory.isActive) {
        return sendError(
          res,
          409,
          "CATEGORY_INACTIVE",
          "Inactive categories cannot be newly assigned",
        );
      }

      if (journey.categoryId === nextCategory.id) {
        return res.json({
          trackingId: journey.trackingId,
          category: { id: nextCategory.id, name: nextCategory.name },
          changed: false,
        });
      }

      await prisma.$transaction([
        prisma.journey.update({
          where: { id: journey.id },
          data: { categoryId: nextCategory.id },
        }),
        prisma.activityLog.create({
          data: {
            journeyId: journey.id,
            stageId: allowedAssignment.stageId,
            action: "CATEGORY_CHANGED",
            previousValue: journey.category?.name ?? null,
            newValue: nextCategory.name,
            performedById: req.user.id,
          },
        }),
      ]);

      return res.json({
        trackingId: journey.trackingId,
        category: { id: nextCategory.id, name: nextCategory.name },
        changed: true,
      });
    } catch (err) {
      return next(err);
    }
  },
);

// 7a. List active fee categories for Stage 7 (A.Y. 2025-26)
router.get(
  "/fee-categories",
  requireRole("STAFF"),
  async (req, res, next) => {
    try {
      const feeCategories = await prisma.feeCategory.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      });
      return res.json({
        feeCategories: feeCategories.map(formatFeeCategoryOption),
      });
    } catch (err) {
      return next(err);
    }
  },
);

// 7b. Select or update Fee Category (Stage 7 staff only, ONLY while Stage 7 is PENDING)
router.patch(
  "/journeys/:trackingId/fee-category",
  requireRole("STAFF"),
  async (req, res, next) => {
    const parsed = feeCategoryPatchSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return sendError(
        res,
        400,
        "VALIDATION_ERROR",
        "Valid numeric feeCategoryId is required",
      );
    }

    const trackingId = String(req.params.trackingId || "").trim().toUpperCase();
    const { feeCategoryId } = parsed.data;

    try {
      const stage7Assignment = await prisma.staffStage.findFirst({
        where: {
          userId: req.user.id,
          stage: { order: 7 },
        },
        select: { stageId: true },
      });

      if (!stage7Assignment) {
        return sendError(
          res,
          403,
          "NOT_ASSIGNED",
          "Only staff assigned to Step 7 (Fees Payment) can set Fee Category",
        );
      }

      const outcome = await prisma.$transaction(async (tx) => {
        const [journey, nextFee] = await Promise.all([
          tx.journey.findUnique({
            where: { trackingId },
            select: {
              id: true,
              trackingId: true,
              status: true,
              feeCategoryId: true,
              feeCategory: { select: { name: true } },
              journeyStages: {
                where: { stageId: stage7Assignment.stageId },
                select: { status: true },
              },
            },
          }),
          tx.feeCategory.findUnique({
            where: { id: feeCategoryId },
          }),
        ]);

        if (!journey) {
          throw new HttpError(404, "JOURNEY_NOT_FOUND", "Journey not found");
        }
        if (journey.status !== "IN_PROGRESS") {
          throw new HttpError(
            409,
            "JOURNEY_NOT_IN_PROGRESS",
            "Fee Category can only be changed while the journey is in progress",
          );
        }
        const stage7State = journey.journeyStages[0]?.status;
        if (stage7State !== "PENDING") {
          throw new HttpError(
            409,
            "STAGE_NOT_PENDING",
            "Fee Category can only be selected or changed while Stage 7 is pending",
          );
        }
        if (!nextFee) {
          throw new HttpError(404, "FEE_CATEGORY_NOT_FOUND", "Fee category not found");
        }
        if (!nextFee.isActive) {
          throw new HttpError(
            409,
            "FEE_CATEGORY_INACTIVE",
            "Inactive fee categories cannot be newly assigned",
          );
        }

        if (journey.feeCategoryId === nextFee.id) {
          return {
            trackingId: journey.trackingId,
            feeCategory: formatFeeCategoryOption(nextFee),
            feeSummary: buildFeeSummary(nextFee),
            changed: false,
          };
        }

        await tx.journey.update({
          where: { id: journey.id },
          data: { feeCategoryId: nextFee.id },
        });
        await tx.activityLog.create({
          data: {
            journeyId: journey.id,
            stageId: stage7Assignment.stageId,
            action: "FEE_CATEGORY_CHANGED",
            previousValue: journey.feeCategory?.name ?? null,
            newValue: nextFee.name,
            performedById: req.user.id,
          },
        });

        return {
          trackingId: journey.trackingId,
          feeCategory: formatFeeCategoryOption(nextFee),
          feeSummary: buildFeeSummary(nextFee),
          changed: true,
        };
      });

      return res.json(outcome);
    } catch (err) {
      if (err instanceof HttpError) {
        return sendError(res, err.statusCode, err.code, err.message);
      }
      return next(err);
    }
  },
);

// 8. Final document submission at Stage 3 (saves once, then locks)
router.post(
  "/journeys/:trackingId/document-submission",
  requireRole("STAFF"),
  async (req, res, next) => {
    const trackingId = String(req.params.trackingId || "").trim().toUpperCase();

    try {
      const stage3Assignment = await prisma.staffStage.findFirst({
        where: {
          userId: req.user.id,
          stage: { order: 3 },
        },
        select: { stageId: true },
      });

      if (!stage3Assignment) {
        return sendError(
          res,
          403,
          "NOT_ASSIGNED",
          "Only staff assigned to Step 3 can record final document submission",
        );
      }

      const parsed = documentSubmissionSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        return sendError(
          res,
          400,
          "VALIDATION_ERROR",
          "Category and document submission statuses are required",
        );
      }

      const { categoryId, items } = parsed.data;

      const outcome = await prisma.$transaction(async (tx) => {
        const [journey, nextCategory, activeDocs] = await Promise.all([
          tx.journey.findUnique({
            where: { trackingId },
            select: {
              id: true,
              trackingId: true,
              categoryId: true,
              category: { select: { name: true } },
              admittedStudent: {
                select: {
                  name: true,
                  capNumber: true,
                  department: { select: { name: true } },
                },
              },
              journeyStages: {
                where: { stageId: stage3Assignment.stageId },
                select: { status: true },
              },
              documentSubmission: {
                select: { id: true },
              },
            },
          }),
          tx.admissionCategory.findUnique({
            where: { id: categoryId },
            select: { id: true, name: true, isActive: true },
          }),
          tx.documentItem.findMany({
            where: { kind: "ADMISSION", isActive: true },
            orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
            select: { id: true, name: true, sortOrder: true },
          }),
        ]);

        if (!journey) {
          throw new HttpError(404, "JOURNEY_NOT_FOUND", "Journey not found");
        }
        const stage3Status = journey.journeyStages[0]?.status;
        if (stage3Status !== "PENDING" && stage3Status !== "COMPLETED") {
          throw new HttpError(
            403,
            "NOT_ASSIGNED",
            "Documents can only be submitted once the student has reached Step 3",
          );
        }
        if (journey.documentSubmission) {
          throw new HttpError(
            409,
            "ALREADY_SUBMITTED",
            "Final document submission has already been saved and locked",
          );
        }
        if (!nextCategory) {
          throw new HttpError(404, "CATEGORY_NOT_FOUND", "Admission category not found");
        }
        if (!nextCategory.isActive && nextCategory.id !== journey.categoryId) {
          throw new HttpError(
            409,
            "CATEGORY_INACTIVE",
            "Inactive categories cannot be newly assigned",
          );
        }

        const itemMap = new Map();
        for (const item of items) {
          if (itemMap.has(item.documentId)) {
            throw new HttpError(
              400,
              "VALIDATION_ERROR",
              "Duplicate document items in submission",
            );
          }
          itemMap.set(item.documentId, item);
        }

        if (itemMap.size !== activeDocs.length) {
          throw new HttpError(
            400,
            "VALIDATION_ERROR",
            "All active admission documents must be marked Yes or No",
          );
        }

        const rowsToCreate = [];
        for (const doc of activeDocs) {
          const entry = itemMap.get(doc.id);
          if (!entry) {
            throw new HttpError(
              400,
              "VALIDATION_ERROR",
              "All active admission documents must be marked Yes or No",
            );
          }
          if (
            entry.submitted &&
            entry.copyType !== "ORIGINAL" &&
            entry.copyType !== "XEROX"
          ) {
            throw new HttpError(
              400,
              "VALIDATION_ERROR",
              "Select Original or Xerox for every submitted document",
            );
          }
          rowsToCreate.push({
            documentItemId: doc.id,
            documentName: doc.name,
            sortOrder: doc.sortOrder,
            submitted: entry.submitted,
            copyType: entry.submitted ? entry.copyType : null,
          });
        }

        if (journey.categoryId !== nextCategory.id) {
          await tx.journey.update({
            where: { id: journey.id },
            data: { categoryId: nextCategory.id },
          });
          await tx.activityLog.create({
            data: {
              journeyId: journey.id,
              stageId: stage3Assignment.stageId,
              action: "CATEGORY_CHANGED",
              previousValue: journey.category?.name ?? null,
              newValue: nextCategory.name,
              performedById: req.user.id,
            },
          });
        }

        const created = await tx.documentSubmission.create({
          data: {
            journeyId: journey.id,
            categoryId: nextCategory.id,
            categoryName: nextCategory.name,
            submittedById: req.user.id,
            items: {
              create: rowsToCreate,
            },
          },
          select: {
            id: true,
            categoryId: true,
            categoryName: true,
            submittedAt: true,
            submittedBy: { select: { name: true } },
            items: {
              orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
              select: {
                documentItemId: true,
                documentName: true,
                sortOrder: true,
                submitted: true,
                copyType: true,
              },
            },
          },
        });

        return {
          trackingId: journey.trackingId,
          category: { id: nextCategory.id, name: nextCategory.name },
          documentSubmission: formatDocumentSubmission(
            created,
            journey.admittedStudent,
          ),
        };
      });

      return res.status(201).json(outcome);
    } catch (err) {
      if (err instanceof HttpError) {
        return sendError(res, err.statusCode, err.code, err.message);
      }
      if (err?.code === "P2002") {
        return sendError(
          res,
          409,
          "ALREADY_SUBMITTED",
          "Final document submission has already been saved and locked",
        );
      }
      return next(err);
    }
  },
);

export default router;
