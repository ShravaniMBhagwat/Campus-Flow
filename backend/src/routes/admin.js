import { Router } from "express";
import { z } from "zod";
import { buildAdminStudentsCsv } from "../lib/adminExportCsv.js";
import { buildFeeSummary } from "../lib/fees.js";
import { prisma } from "../lib/prisma.js";
import { sortStaffEntries } from "../lib/sortStaff.js";
import { authenticate } from "../middleware/authenticate.js";
import { adminRateLimiter } from "../middleware/rateLimiters.js";
import { requireRole } from "../middleware/requireRole.js";

const router = Router();

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
router.use(authenticate, adminRateLimiter, requireRole("ADMIN"));

function sendError(res, status, code, message) {
  return res.status(status).json({ error: { code, message } });
}

function queryInteger(defaultValue, maximum = Number.MAX_SAFE_INTEGER) {
  return z.preprocess(
    (value) => (value === undefined ? defaultValue : value),
    z.coerce.number().int().min(1).max(maximum),
  );
}

const studentsQuerySchema = z.object({
  search: z.string().optional().default(""),
  departmentId: z.preprocess(
    (value) => (value === undefined || value === "" ? undefined : value),
    z.coerce.number().int().positive().optional(),
  ),
  categoryId: z.preprocess(
    (value) => (value === undefined || value === "" ? undefined : value),
    z.coerce.number().int().positive().optional(),
  ),
  status: z.enum(["notStarted", "inProgress", "completed"]).optional(),
  stageOrder: z.preprocess(
    (value) => (value === undefined || value === "" ? undefined : value),
    z.coerce.number().int().min(1).max(10).optional(),
  ),
  sort: z.enum(["trackingId", "name", "oldest", "newest"]).default("trackingId"),
  page: queryInteger(1),
  pageSize: queryInteger(10, 50),
});

function isValidIsoDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [, year, month, day] = match.map(Number);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

const isoDateSchema = z.string().refine(isValidIsoDate, "Expected an ISO date (YYYY-MM-DD)");
const activityQuerySchema = z.object({
  action: z
    .enum(["STAGE_COMPLETED", "STAGE_RESET", "CATEGORY_CHANGED", "FEE_CATEGORY_CHANGED"])
    .optional(),
  staffId: z.preprocess(
    (value) => (value === undefined || value === "" ? undefined : value),
    z.coerce.number().int().positive().optional(),
  ),
  stageOrder: z.preprocess(
    (value) => (value === undefined || value === "" ? undefined : value),
    z.coerce.number().int().min(1).max(10).optional(),
  ),
  from: isoDateSchema.optional(),
  to: isoDateSchema.optional(),
  correctionsOnly: z.preprocess((value) => {
    if (value === undefined || value === "") return false;
    if (value === "true") return true;
    if (value === "false") return false;
    return value;
  }, z.boolean()),
  page: queryInteger(1),
  pageSize: queryInteger(20, 100),
});

function utcMidnight(year, month, day) {
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getTime();
}

function istDayStart(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(utcMidnight(year, month, day) - 330 * 60 * 1000);
}

function istDayAfter(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(utcMidnight(year, month, day + 1) - 330 * 60 * 1000);
}

function sendInvalidQuery(res) {
  return sendError(res, 400, "INVALID_QUERY", "Invalid query filter or pagination parameters");
}

router.get("/overview", async (req, res, next) => {
  try {
    const [
      registeredStudents,
      journeyGroups,
      stages,
      stageGroups,
      departmentRows,
      staff,
      completionGroups,
      staffCorrections,
      recentLogs,
      correctionCount,
    ] = await Promise.all([
      prisma.admittedStudent.count(),
      prisma.journey.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
      prisma.stage.findMany({
        orderBy: { order: "asc" },
        select: { id: true, order: true, name: true },
      }),
      prisma.journeyStage.groupBy({
        by: ["stageId", "status"],
        _count: { _all: true },
      }),
      prisma.$queryRaw`
        SELECT
          d."id" AS "departmentId",
          d."name" AS "name",
          COUNT(s."id")::int AS "registered",
          COUNT(j."id")::int AS "started",
          COUNT(j."id") FILTER (WHERE j."status" = 'IN_PROGRESS')::int AS "inProgress",
          COUNT(j."id") FILTER (WHERE j."status" = 'COMPLETED')::int AS "completed"
        FROM "Department" d
        LEFT JOIN "AdmittedStudent" s ON s."departmentId" = d."id"
        LEFT JOIN "Journey" j ON j."admittedStudentId" = s."id"
        WHERE d."isActive" = true
        GROUP BY d."id", d."name"
        ORDER BY d."name" ASC, d."id" ASC
      `,
      prisma.user.findMany({
        where: { role: "STAFF" },
        orderBy: [{ name: "asc" }, { id: "asc" }],
        select: {
          id: true,
          name: true,
          staffStages: { select: { stage: { select: { order: true } } } },
        },
      }),
      prisma.activityLog.groupBy({
        by: ["performedById", "stageId"],
        where: { action: "STAGE_COMPLETED" },
        _count: { _all: true },
      }),
      prisma.$queryRaw`
        SELECT
          "performedById" AS "staffId",
          COUNT(DISTINCT "correctionEventId")::int AS "corrections"
        FROM "ActivityLog"
        WHERE "action" = 'STAGE_RESET' AND "correctionEventId" IS NOT NULL
        GROUP BY "performedById"
      `,
      prisma.activityLog.findMany({
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 8,
        select: {
          createdAt: true,
          action: true,
          reason: true,
          referenceNumber: true,
          stage: { select: { order: true } },
          performedBy: { select: { name: true } },
          journey: { select: { trackingId: true } },
        },
      }),
      prisma.$queryRaw`
        SELECT COUNT(DISTINCT "correctionEventId")::int AS "count"
        FROM "ActivityLog"
        WHERE "action" = 'STAGE_RESET' AND "correctionEventId" IS NOT NULL
      `,
    ]);

    const statusCounts = new Map(
      journeyGroups.map((entry) => [entry.status, entry._count._all]),
    );
    const inProgress = statusCounts.get("IN_PROGRESS") || 0;
    const completed = statusCounts.get("COMPLETED") || 0;
    const started = inProgress + completed;
    const stageCountMap = new Map();
    for (const entry of stageGroups) {
      const current = stageCountMap.get(entry.stageId) || { waiting: 0, completed: 0 };
      if (entry.status === "PENDING") current.waiting = entry._count._all;
      if (entry.status === "COMPLETED") current.completed = entry._count._all;
      stageCountMap.set(entry.stageId, current);
    }

    const stageCounts = stages.map((stage) => ({
      order: stage.order,
      name: stage.name,
      waiting: stageCountMap.get(stage.id)?.waiting || 0,
      completed: stageCountMap.get(stage.id)?.completed || 0,
    }));
    const maxWaiting = Math.max(0, ...stageCounts.map((stage) => stage.waiting));
    const busiestStageOrder =
      maxWaiting > 0
        ? stageCounts.find((stage) => stage.waiting === maxWaiting).order
        : null;
    const completionsByStaff = new Map();
    for (const entry of completionGroups) {
      const counts = completionsByStaff.get(entry.performedById) || new Map();
      counts.set(entry.stageId, entry._count._all);
      completionsByStaff.set(entry.performedById, counts);
    }
    const correctionsByStaff = new Map(
      staffCorrections.map((entry) => [entry.staffId, entry.corrections]),
    );

    return res.json({
      registeredStudents,
      journeysStarted: started,
      notStarted: registeredStudents - started,
      inProgress,
      completed,
      stageCounts,
      busiestStageOrder,
      correctionsLogged: correctionCount[0]?.count || 0,
      departmentRows,
      staffCompletions: sortStaffEntries(
        staff.map((entry) => {
          const assignedStages = entry.staffStages
            .map((assignment) => assignment.stage.order)
            .sort((a, b) => a - b);
          const completionCount = [...(completionsByStaff.get(entry.id)?.values() || [])]
            .reduce((sum, count) => sum + count, 0);
          return {
            staffId: entry.id,
            name: entry.name,
            stageOrders: assignedStages,
            completions: completionCount,
            corrections: correctionsByStaff.get(entry.id) || 0,
          };
        }),
        (entry) => entry.stageOrders,
        (entry) => entry.staffId,
      ),
      recentActivity: recentLogs.map((log) => ({
        time: log.createdAt,
        staffName: log.performedBy.name,
        action: log.action,
        stageOrder: log.stage?.order ?? null,
        trackingId: log.journey.trackingId,
        reason: log.reason,
        referenceNumber: log.referenceNumber,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

function buildStudentsWhere({ search, departmentId, categoryId, status, stageOrder }) {
  const trimmedSearch = String(search || "").trim();
  const where = {
    ...(departmentId ? { departmentId } : {}),
  };
  const filters = [];

  if (trimmedSearch) {
    filters.push({
      OR: [
        { name: { contains: trimmedSearch, mode: "insensitive" } },
        { capNumber: { contains: trimmedSearch, mode: "insensitive" } },
        {
          journey: {
            is: { trackingId: { contains: trimmedSearch, mode: "insensitive" } },
          },
        },
      ],
    });
  }
  if (categoryId) {
    filters.push({
      OR: [
        { journey: { is: { categoryId } } },
        { AND: [{ journey: { is: null } }, { categoryId }] },
      ],
    });
  }
  if (status === "notStarted") filters.push({ journey: { is: null } });
  if (status === "inProgress") {
    filters.push({ journey: { is: { status: "IN_PROGRESS" } } });
  }
  if (status === "completed") {
    filters.push({ journey: { is: { status: "COMPLETED" } } });
  }
  if (stageOrder) {
    filters.push({
      journey: {
        is: {
          journeyStages: {
            some: {
              stage: { is: { order: stageOrder } },
              status: status === "completed" ? "COMPLETED" : "PENDING",
            },
          },
        },
      },
    });
  }
  if (filters.length > 0) where.AND = filters;
  return where;
}

function buildStudentsOrderBy(sort) {
  if (sort === "name") return [{ name: "asc" }, { id: "asc" }];
  if (sort === "oldest" || sort === "newest") {
    return [
      { journey: { createdAt: sort === "oldest" ? "asc" : "desc" } },
      { id: "asc" },
    ];
  }
  return [{ journey: { trackingId: "asc" } }, { id: "asc" }];
}

router.get("/students", async (req, res, next) => {
  const parsed = studentsQuerySchema.safeParse(req.query);
  if (!parsed.success) return sendInvalidQuery(res);

  const { sort, page, pageSize } = parsed.data;
  const where = buildStudentsWhere(parsed.data);
  const orderBy = buildStudentsOrderBy(sort);

  try {
    const [students, total] = await Promise.all([
      prisma.admittedStudent.findMany({
        where,
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          capNumber: true,
          name: true,
          meritNo: true,
          meritPercent: true,
          gender: true,
          technical: true,
          admissionCategory: true,
          deptCode: true,
          admissionRound: true,
          lockedUntil: true,
          category: { select: { name: true } },
          department: { select: { name: true } },
          journey: {
            select: {
              id: true,
              trackingId: true,
              status: true,
              journeyStages: {
                where: { status: { in: ["PENDING", "COMPLETED"] } },
                orderBy: { stage: { order: "asc" } },
                select: { status: true, stage: { select: { order: true } } },
              },
              category: { select: { name: true } },
              feeCategory: { select: { name: true } },
            },
          },
        },
      }),
      prisma.admittedStudent.count({ where }),
    ]);
    const journeyIds = students.flatMap((student) =>
      student.journey ? [student.journey.id] : [],
    );
    const latestActivities =
      journeyIds.length > 0
        ? await prisma.activityLog.groupBy({
            by: ["journeyId"],
            where: { journeyId: { in: journeyIds } },
            _max: { createdAt: true },
          })
        : [];
    const lastActivityByJourney = new Map(
      latestActivities.map((entry) => [entry.journeyId, entry._max.createdAt]),
    );

    const now = new Date();
    const rows = students.map((student) => {
      const journey = student.journey;
      const currentStage =
        journey?.journeyStages.find((stage) => stage.status === "PENDING") ||
        journey?.journeyStages[journey.journeyStages.length - 1];
      const isLocked = Boolean(student.lockedUntil && student.lockedUntil > now);
      return {
        studentId: student.id,
        capNumber: student.capNumber,
        meritNo: student.meritNo ?? null,
        meritPercent:
          student.meritPercent !== null && student.meritPercent !== undefined
            ? Number(student.meritPercent)
            : null,
        gender: student.gender ?? null,
        technical: student.technical ?? null,
        admissionCategory: student.admissionCategory ?? null,
        feeCategoryName: journey?.feeCategory?.name ?? null,
        deptCode: student.deptCode ?? null,
        admissionRound: student.admissionRound,
        trackingId: journey?.trackingId ?? null,
        name: student.name,
        departmentName: student.department.name,
        categoryName: journey?.category?.name ?? student.category?.name ?? null,
        status: !journey ? "notStarted" : journey.status === "COMPLETED" ? "completed" : "inProgress",
        isLocked,
        currentStageOrder: currentStage?.stage.order ?? null,
        lastActivityAt: journey ? lastActivityByJourney.get(journey.id) ?? null : null,
      };
    });

    return res.json({ rows, total, page, pageSize });
  } catch (err) {
    return next(err);
  }
});

router.get("/students/export", async (req, res, next) => {
  const parsed = studentsQuerySchema.safeParse(req.query);
  if (!parsed.success) return sendInvalidQuery(res);

  const where = buildStudentsWhere(parsed.data);
  const orderBy = buildStudentsOrderBy(parsed.data.sort);

  try {
    const students = await prisma.admittedStudent.findMany({
      where,
      orderBy,
      select: {
        id: true,
        capNumber: true,
        name: true,
        meritNo: true,
        meritPercent: true,
        gender: true,
        technical: true,
        admissionCategory: true,
        deptCode: true,
        admissionRound: true,
        department: { select: { name: true } },
        category: { select: { name: true } },
        journey: {
          select: {
            trackingId: true,
            status: true,
            category: { select: { name: true } },
            feeCategory: {
              select: {
                name: true,
                tuitionFee: true,
                developmentFee: true,
                otherFee: true,
                insuranceFee: true,
              },
            },
            journeyStages: {
              orderBy: { stage: { order: "asc" } },
              select: {
                status: true,
                completedAt: true,
                referenceNumber: true,
                stage: { select: { order: true } },
              },
            },
          },
        },
      },
    });

    const csv = buildAdminStudentsCsv(students);

    await prisma.adminAuditLog.create({
      data: {
        action: "STUDENTS_EXPORTED",
        targetType: "AdmittedStudent",
        targetId: "export",
        summary: `Exported ${students.length} student record(s) to CSV`,
        previousValue: null,
        newValue: JSON.stringify({ rowCount: students.length }),
        performedById: req.user.id,
      },
    });

    res.set("Cache-Control", "no-store");
    res.set("Content-Type", "text/csv; charset=utf-8");
    res.set("Content-Disposition", 'attachment; filename="campus-flow-students.csv"');
    return res.send(csv);
  } catch (err) {
    return next(err);
  }
});

router.get("/journeys/:trackingId", async (req, res, next) => {
  const trackingId = String(req.params.trackingId || "").trim().toUpperCase();
  if (!trackingId) return sendError(res, 400, "INVALID_TRACKING_ID", "Valid tracking ID is required");

  try {
    const journey = await prisma.journey.findUnique({
      where: { trackingId },
      select: {
        id: true,
        trackingId: true,
        status: true,
        createdAt: true,
        completedAt: true,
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
          select: {
            stageId: true,
            status: true,
            completedAt: true,
            referenceNumber: true,
            completedBy: { select: { name: true } },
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
      },
    });
    if (!journey) return sendError(res, 404, "JOURNEY_NOT_FOUND", "Journey not found");

    const stages = await prisma.stage.findMany({
      orderBy: { order: "asc" },
      select: { id: true, order: true, name: true },
    });
    const progressByStage = new Map(journey.journeyStages.map((stage) => [stage.stageId, stage]));

    return res.json({
      trackingId: journey.trackingId,
      name: journey.admittedStudent.name,
      course: journey.admittedStudent.course,
      department: {
        id: journey.admittedStudent.department.id,
        name: journey.admittedStudent.department.name,
      },
      category: journey.category,
      feeSummary: buildFeeSummary(journey.feeCategory),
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
      capNumber: journey.admittedStudent.capNumber,
      admissionRound: journey.admittedStudent.admissionRound,
      mobile: journey.admittedStudent.mobile,
      email: journey.admittedStudent.email,
      status: journey.status,
      createdAt: journey.createdAt,
      completedAt: journey.completedAt,
      stages: stages.map((stage) => {
        const progress = progressByStage.get(stage.id);
        return {
          order: stage.order,
          name: stage.name,
          status: progress?.status ?? "LOCKED",
          completedByName: progress?.completedBy?.name ?? null,
          completedAt: progress?.completedAt ?? null,
          referenceNumber: progress?.referenceNumber ?? null,
        };
      }),
      history: journey.activityLogs.map((log) => ({
        time: log.createdAt,
        staffName: log.performedBy.name,
        action: log.action,
        stageOrder: log.stage?.order ?? null,
        trackingId: journey.trackingId,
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
});

router.get("/activity", async (req, res, next) => {
  const parsed = activityQuerySchema.safeParse(req.query);
  if (!parsed.success) return sendInvalidQuery(res);
  const { action, staffId, stageOrder, from, to, correctionsOnly, page, pageSize } =
    parsed.data;
  if (from && to && from > to) return sendInvalidQuery(res);

  const where = {
    ...(action ? { action } : {}),
    ...(staffId ? { performedById: staffId } : {}),
    ...(correctionsOnly
      ? { action: "STAGE_RESET", correctionEventId: { not: null } }
      : {}),
    ...(stageOrder ? { stage: { is: { order: stageOrder } } } : {}),
    ...(from || to
      ? {
          createdAt: {
            ...(from ? { gte: istDayStart(from) } : {}),
            ...(to ? { lt: istDayAfter(to) } : {}),
          },
        }
      : {}),
  };
  if (action && correctionsOnly && action !== "STAGE_RESET") return sendInvalidQuery(res);

  try {
    const [logs, total] = await Promise.all([
      prisma.activityLog.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          createdAt: true,
          action: true,
          previousValue: true,
          newValue: true,
          reason: true,
          referenceNumber: true,
          correctionEventId: true,
          stage: { select: { order: true } },
          performedBy: { select: { id: true, name: true } },
          journey: { select: { trackingId: true } },
        },
      }),
      prisma.activityLog.count({ where }),
    ]);

    return res.json({
      rows: logs.map((log) => ({
        time: log.createdAt,
        staffId: log.performedBy.id,
        staffName: log.performedBy.name,
        action: log.action,
        stageOrder: log.stage?.order ?? null,
        trackingId: log.journey.trackingId,
        previousValue: log.previousValue,
        newValue: log.newValue,
        reason: log.reason,
        referenceNumber: log.referenceNumber,
        correctionEventId: log.correctionEventId,
      })),
      total,
      page,
      pageSize,
    });
  } catch (err) {
    return next(err);
  }
});

router.get("/staff-report", async (req, res, next) => {
  try {
    const [staff, completionGroups, correctionGroups, lastActivities] = await Promise.all([
      prisma.user.findMany({
        where: { role: "STAFF" },
        orderBy: [{ name: "asc" }, { id: "asc" }],
        select: {
          id: true,
          name: true,
          staffStages: {
            orderBy: { stage: { order: "asc" } },
            select: { stage: { select: { id: true, order: true, name: true } } },
          },
        },
      }),
      prisma.activityLog.groupBy({
        by: ["performedById", "stageId"],
        where: { action: "STAGE_COMPLETED" },
        _count: { _all: true },
      }),
      prisma.$queryRaw`
        SELECT
          "performedById" AS "staffId",
          COUNT(DISTINCT "correctionEventId")::int AS "corrections"
        FROM "ActivityLog"
        WHERE "action" = 'STAGE_RESET' AND "correctionEventId" IS NOT NULL
        GROUP BY "performedById"
      `,
      prisma.activityLog.groupBy({
        by: ["performedById"],
        _max: { createdAt: true },
      }),
    ]);
    const completionCounts = new Map();
    for (const entry of completionGroups) {
      const items = completionCounts.get(entry.performedById) || new Map();
      items.set(entry.stageId, entry._count._all);
      completionCounts.set(entry.performedById, items);
    }
    const correctionsByStaff = new Map(
      correctionGroups.map((entry) => [entry.staffId, entry.corrections]),
    );
    const lastActivityByStaff = new Map(
      lastActivities.map((entry) => [entry.performedById, entry._max.createdAt]),
    );

    return res.json({
      staff: sortStaffEntries(
        staff.map((person) => ({
          staffId: person.id,
          name: person.name,
          assignedStages: person.staffStages.map(({ stage }) => ({
            order: stage.order,
            name: stage.name,
          })),
          completions: person.staffStages.map(({ stage }) => ({
            stageOrder: stage.order,
            count: completionCounts.get(person.id)?.get(stage.id) || 0,
          })),
          corrections: correctionsByStaff.get(person.id) || 0,
          lastActivityAt: lastActivityByStaff.get(person.id) ?? null,
        })),
        (entry) => entry.assignedStages.map((s) => s.order),
        (entry) => entry.staffId,
      ),
    });
  } catch (err) {
    return next(err);
  }
});

router.get("/categories", async (req, res, next) => {
  try {
    const categories = await prisma.admissionCategory.findMany({
      orderBy: [{ name: "asc" }, { id: "asc" }],
      select: { id: true, name: true },
    });
    return res.json({ categories });
  } catch (err) {
    return next(err);
  }
});

router.get("/departments", async (req, res, next) => {
  try {
    const departments = await prisma.department.findMany({
      where: { isActive: true },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      select: { id: true, name: true },
    });
    return res.json({ departments });
  } catch (err) {
    return next(err);
  }
});

router.post("/students/:studentId/unlock", async (req, res, next) => {
  const studentId = Number(req.params.studentId);
  if (!Number.isInteger(studentId) || studentId <= 0) {
    return sendError(res, 400, "INVALID_STUDENT_ID", "Valid student ID is required");
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const student = await tx.admittedStudent.findUnique({
        where: { id: studentId },
        select: {
          id: true,
          name: true,
          failedVerifyCount: true,
          lockedUntil: true,
        },
      });
      if (!student) return null;

      const wasLocked = Boolean(
        student.lockedUntil && student.lockedUntil > new Date(),
      );

      await tx.admittedStudent.update({
        where: { id: student.id },
        data: { failedVerifyCount: 0, lockedUntil: null },
      });

      await tx.adminAuditLog.create({
        data: {
          action: "STUDENT_UNLOCKED",
          targetType: "AdmittedStudent",
          targetId: String(student.id),
          summary: `Cleared student entry lockout for "${student.name}" (ID ${student.id})`,
          previousValue: JSON.stringify({
            isLocked: wasLocked,
            failedVerifyCount: student.failedVerifyCount,
          }),
          newValue: JSON.stringify({
            isLocked: false,
            failedVerifyCount: 0,
          }),
          performedById: req.user.id,
        },
      });

      return { unlocked: true, studentId: student.id };
    });

    if (!result) {
      return sendError(res, 404, "STUDENT_NOT_FOUND", "Student not found");
    }
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

export default router;
