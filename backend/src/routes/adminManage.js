import bcrypt from "bcrypt";
import { Router } from "express";
import { z } from "zod";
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

class HttpError extends Error {
  constructor(statusCode, code, message) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

function sendError(res, status, code, message) {
  return res.status(status).json({ error: { code, message } });
}

function parsePositiveId(raw) {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function handleRouteError(err, res, next) {
  if (err instanceof HttpError) {
    return sendError(res, err.statusCode, err.code, err.message);
  }
  if (err?.code === "P2002") {
    return sendError(res, 409, "CONFLICT", "A record with this value already exists");
  }
  return next(err);
}

const passwordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters")
  .refine(
    (val) => Buffer.byteLength(val, "utf8") <= 72,
    "Password must not exceed 72 bytes",
  );

const emailSchema = z.string().trim().toLowerCase().email();

const createStaffSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    email: emailSchema,
    password: passwordSchema,
    departmentId: z.coerce.number().int().positive().nullable().optional(),
    stageIds: z.array(z.coerce.number().int().positive()).optional().default([]),
  })
  .strict();

const updateStaffSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    email: emailSchema.optional(),
    departmentId: z.coerce.number().int().positive().nullable().optional(),
    stageIds: z.array(z.coerce.number().int().positive()).optional(),
  })
  .strict();

const resetPasswordSchema = z.object({ password: passwordSchema }).strict();
const statusPatchSchema = z.object({ isActive: z.boolean() }).strict();

const stagePatchSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    defaultLocation: z.string().trim().max(200).nullable().optional(),
    instructions: z.string().trim().max(500).nullable().optional(),
    requiresReference: z.boolean().optional(),
    referenceLabel: z.string().trim().max(120).nullable().optional(),
  })
  .strict();

const stageLocationPutSchema = z
  .object({
    stageId: z.coerce.number().int().positive(),
    departmentId: z.coerce.number().int().positive(),
    text: z.string().trim().min(1).max(200),
  })
  .strict();

const deptPhonePatchSchema = z
  .object({
    coordinatorPhone: z.string().trim().max(40).nullable(),
  })
  .strict();

const globalPhonePatchSchema = z
  .object({
    value: z.string().trim().min(1).max(40),
  })
  .strict();

const categoryCreateSchema = z
  .object({ name: z.string().trim().min(1).max(80) })
  .strict();

const categoryPatchSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

const documentCreateSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    kind: z.enum(["ADMISSION", "SCHOLARSHIP"]),
    appliesToAll: z.boolean().optional().default(false),
    isConditional: z.boolean().optional().default(false),
    note: z.string().trim().max(250).nullable().optional(),
    sortOrder: z.coerce.number().int().min(1).max(999),
  })
  .strict();

const documentPatchSchema = z
  .object({
    name: z.string().trim().min(1).max(200).optional(),
    kind: z.enum(["ADMISSION", "SCHOLARSHIP"]).optional(),
    appliesToAll: z.boolean().optional(),
    isConditional: z.boolean().optional(),
    note: z.string().trim().max(250).nullable().optional(),
    sortOrder: z.coerce.number().int().min(1).max(999).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

const categoryDocsPutSchema = z
  .object({
    items: z.array(
      z
        .object({
          documentId: z.coerce.number().int().positive(),
          isConditionalOverride: z.boolean().nullable().optional(),
          noteOverride: z.string().trim().max(250).nullable().optional(),
        })
        .strict(),
    ),
  })
  .strict();

const staffSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  departmentId: true,
  isActive: true,
  createdAt: true,
  department: { select: { id: true, name: true } },
  staffStages: {
    select: {
      stage: { select: { id: true, order: true, name: true } },
    },
  },
};

function formatUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    departmentId: user.departmentId,
    department: user.department ? { id: user.department.id, name: user.department.name } : null,
    isActive: user.isActive,
    createdAt: user.createdAt,
    stages: (user.staffStages || [])
      .map((entry) => entry.stage)
      .sort((a, b) => a.order - b.order),
  };
}

async function writeAdminAudit(
  tx,
  { action, targetType, targetId, summary, previousValue = null, newValue = null, performedById },
) {
  await tx.adminAuditLog.create({
    data: {
      action,
      targetType,
      targetId: String(targetId),
      summary,
      previousValue: previousValue === null || previousValue === undefined ? null : String(previousValue),
      newValue: newValue === null || newValue === undefined ? null : String(newValue),
      performedById,
    },
  });
}

async function getUncoveredStageWarnings(tx) {
  const stages = await tx.stage.findMany({
    orderBy: { order: "asc" },
    select: {
      order: true,
      name: true,
      staffStages: {
        where: { user: { isActive: true, role: "STAFF" } },
        select: { userId: true },
      },
    },
  });
  return stages
    .filter((s) => s.staffStages.length === 0)
    .map((s) => ({
      stageOrder: s.order,
      stageName: s.name,
      message: `Step ${s.order} (${s.name}) currently has no active staff assigned.`,
    }));
}

async function validateStageAndDept(tx, stageIds, departmentId) {
  const uniqueStageIds = [...new Set(stageIds || [])];
  if (uniqueStageIds.length > 0) {
    const foundStages = await tx.stage.findMany({
      where: { id: { in: uniqueStageIds } },
      select: { id: true },
    });
    if (foundStages.length !== uniqueStageIds.length) {
      throw new HttpError(400, "INVALID_STAGE", "One or more selected stages do not exist");
    }
  }
  if (departmentId !== undefined && departmentId !== null) {
    const dept = await tx.department.findUnique({
      where: { id: departmentId },
      select: { id: true },
    });
    if (!dept) {
      throw new HttpError(400, "INVALID_DEPARTMENT", "Selected department does not exist");
    }
  }
  return uniqueStageIds;
}

// 1. Staff accounts & stage assignments
router.get("/staff", async (req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      orderBy: [{ role: "asc" }, { name: "asc" }, { id: "asc" }],
      select: staffSelect,
    });
    const formatted = users.map(formatUser);
    return res.json({
      users: sortStaffEntries(
        formatted,
        (entry) => entry.stages.map((stage) => stage.order),
        (entry) => entry.id,
      ),
    });
  } catch (err) {
    return next(err);
  }
});

router.post("/staff", async (req, res, next) => {
  if (req.body && "role" in req.body) {
    return sendError(res, 400, "ROLE_NOT_ALLOWED", "Only STAFF accounts can be created");
  }
  const parsed = createStaffSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid staff input");
  }

  const { name, email, password, departmentId = null, stageIds } = parsed.data;
  try {
    const passwordHash = await bcrypt.hash(password, 10);

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({ where: { email }, select: { id: true } });
      if (existing) {
        throw new HttpError(409, "EMAIL_TAKEN", "An account with this email already exists");
      }

      const uniqueStageIds = await validateStageAndDept(tx, stageIds, departmentId);

      const created = await tx.user.create({
        data: {
          name,
          email,
          passwordHash,
          role: "STAFF",
          departmentId,
          isActive: true,
          ...(uniqueStageIds.length > 0
            ? { staffStages: { create: uniqueStageIds.map((stageId) => ({ stageId })) } }
            : {}),
        },
        select: staffSelect,
      });

      const formatted = formatUser(created);
      await writeAdminAudit(tx, {
        action: "STAFF_CREATED",
        targetType: "USER",
        targetId: created.id,
        summary: `Created staff account ${created.name} (${created.email})`,
        newValue: JSON.stringify({
          name: formatted.name,
          email: formatted.email,
          departmentId: formatted.departmentId,
          stageOrders: formatted.stages.map((s) => s.order),
        }),
        performedById: req.user.id,
      });

      const warnings = await getUncoveredStageWarnings(tx);
      return { user: formatted, warnings };
    });

    return res.status(201).json(result);
  } catch (err) {
    return handleRouteError(err, res, next);
  }
});

router.patch("/staff/:userId", async (req, res, next) => {
  const userId = parsePositiveId(req.params.userId);
  if (!userId) return sendError(res, 400, "INVALID_USER_ID", "Valid userId is required");
  if (req.body && "role" in req.body) {
    return sendError(res, 400, "ROLE_IMMUTABLE", "Account role cannot be changed");
  }

  const parsed = updateStaffSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid staff update");
  }

  const updates = parsed.data;
  try {
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({ where: { id: userId }, select: staffSelect });
      if (!existing) throw new HttpError(404, "USER_NOT_FOUND", "User not found");
      if (existing.role !== "STAFF") {
        throw new HttpError(403, "STAFF_ONLY_EDIT", "Only STAFF accounts can be edited");
      }

      if (updates.email && updates.email !== existing.email) {
        const dup = await tx.user.findUnique({
          where: { email: updates.email },
          select: { id: true },
        });
        if (dup) throw new HttpError(409, "EMAIL_TAKEN", "An account with this email already exists");
      }

      const uniqueStageIds =
        updates.stageIds !== undefined
          ? await validateStageAndDept(tx, updates.stageIds, updates.departmentId)
          : await validateStageAndDept(tx, [], updates.departmentId);

      if (updates.stageIds !== undefined) {
        await tx.staffStage.deleteMany({ where: { userId } });
        if (uniqueStageIds.length > 0) {
          await tx.staffStage.createMany({
            data: uniqueStageIds.map((stageId) => ({ userId, stageId })),
          });
        }
      }

      const updated = await tx.user.update({
        where: { id: userId },
        data: {
          ...(updates.name !== undefined ? { name: updates.name } : {}),
          ...(updates.email !== undefined ? { email: updates.email } : {}),
          ...(updates.departmentId !== undefined ? { departmentId: updates.departmentId } : {}),
        },
        select: staffSelect,
      });

      const prevFormatted = formatUser(existing);
      const nextFormatted = formatUser(updated);

      await writeAdminAudit(tx, {
        action: "STAFF_UPDATED",
        targetType: "USER",
        targetId: userId,
        summary: `Updated staff account ${nextFormatted.name} (${nextFormatted.email})`,
        previousValue: JSON.stringify({
          name: prevFormatted.name,
          email: prevFormatted.email,
          departmentId: prevFormatted.departmentId,
          stageOrders: prevFormatted.stages.map((s) => s.order),
        }),
        newValue: JSON.stringify({
          name: nextFormatted.name,
          email: nextFormatted.email,
          departmentId: nextFormatted.departmentId,
          stageOrders: nextFormatted.stages.map((s) => s.order),
        }),
        performedById: req.user.id,
      });

      const warnings = await getUncoveredStageWarnings(tx);
      return { user: nextFormatted, warnings };
    });

    return res.json(result);
  } catch (err) {
    return handleRouteError(err, res, next);
  }
});

router.post("/staff/:userId/reset-password", async (req, res, next) => {
  const userId = parsePositiveId(req.params.userId);
  if (!userId) return sendError(res, 400, "INVALID_USER_ID", "Valid userId is required");

  const parsed = resetPasswordSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "Valid password required");
  }

  try {
    const passwordHash = await bcrypt.hash(parsed.data.password, 10);

    await prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({
        where: { id: userId },
        select: { id: true, name: true, email: true, role: true },
      });
      if (!existing) throw new HttpError(404, "USER_NOT_FOUND", "User not found");
      if (existing.role !== "STAFF") {
        throw new HttpError(403, "STAFF_ONLY_EDIT", "Only STAFF passwords can be reset here");
      }

      // Increment tokenVersion atomically so all previously issued tokens become invalid.
      await tx.user.update({
        where: { id: userId },
        data: {
          passwordHash,
          tokenVersion: { increment: 1 },
        },
      });

      await writeAdminAudit(tx, {
        action: "STAFF_PASSWORD_RESET",
        targetType: "USER",
        targetId: userId,
        summary: `Reset password for staff account ${existing.name} (${existing.email})`,
        performedById: req.user.id,
      });
    });

    return res.json({ ok: true });
  } catch (err) {
    return handleRouteError(err, res, next);
  }
});

router.patch("/staff/:userId/status", async (req, res, next) => {
  const userId = parsePositiveId(req.params.userId);
  if (!userId) return sendError(res, 400, "INVALID_USER_ID", "Valid userId is required");

  const parsed = statusPatchSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return sendError(res, 400, "VALIDATION_ERROR", "Boolean isActive is required");
  }

  const { isActive } = parsed.data;
  try {
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({ where: { id: userId }, select: staffSelect });
      if (!existing) throw new HttpError(404, "USER_NOT_FOUND", "User not found");

      if (existing.role === "ADMIN" && isActive === false) {
        // Lock active admin rows with FOR UPDATE so concurrent deactivations cannot remove all admins.
        const activeAdmins = await tx.$queryRaw`
          SELECT "id"
          FROM "User"
          WHERE "role" = 'ADMIN' AND "isActive" = true
          FOR UPDATE
        `;
        const remaining = activeAdmins.filter((row) => row.id !== userId);
        if (remaining.length === 0) {
          throw new HttpError(
            409,
            "LAST_ACTIVE_ADMIN",
            "Cannot deactivate the last active administrator",
          );
        }
      }

      const updated = await tx.user.update({
        where: { id: userId },
        data: { isActive },
        select: staffSelect,
      });

      if (existing.isActive !== isActive) {
        await writeAdminAudit(tx, {
          action: "STAFF_STATUS_CHANGED",
          targetType: "USER",
          targetId: userId,
          summary: `${isActive ? "Activated" : "Deactivated"} ${existing.role.toLowerCase()} account ${existing.name} (${existing.email})`,
          previousValue: existing.isActive ? "ACTIVE" : "INACTIVE",
          newValue: isActive ? "ACTIVE" : "INACTIVE",
          performedById: req.user.id,
        });
      }

      const warnings = await getUncoveredStageWarnings(tx);
      return { user: formatUser(updated), warnings };
    });

    return res.json(result);
  } catch (err) {
    return handleRouteError(err, res, next);
  }
});

// 2. Stage editing (order immutable; Stage 8 receipt requirement enforced)
router.get("/stages", async (req, res, next) => {
  try {
    const stages = await prisma.stage.findMany({
      orderBy: { order: "asc" },
      select: {
        id: true,
        order: true,
        name: true,
        defaultLocation: true,
        instructions: true,
        isDepartmentSpecific: true,
        requiresReference: true,
        referenceLabel: true,
      },
    });
    return res.json({ stages });
  } catch (err) {
    return next(err);
  }
});

router.patch("/stages/:stageId", async (req, res, next) => {
  const stageId = parsePositiveId(req.params.stageId);
  if (!stageId) return sendError(res, 400, "INVALID_STAGE_ID", "Valid stageId is required");
  if (req.body && "order" in req.body) {
    return sendError(res, 400, "ORDER_IMMUTABLE", "Stage order is not editable");
  }

  const parsed = stagePatchSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid stage update");
  }

  const updates = parsed.data;
  const cleanNullable = (val) => (val === undefined ? undefined : val === "" ? null : val);

  try {
    const updatedStage = await prisma.$transaction(async (tx) => {
      const existing = await tx.stage.findUnique({ where: { id: stageId } });
      if (!existing) throw new HttpError(404, "STAGE_NOT_FOUND", "Stage not found");

      const nextRequiresRef =
        updates.requiresReference !== undefined
          ? updates.requiresReference
          : existing.requiresReference;
      const nextRefLabel =
        updates.referenceLabel !== undefined
          ? cleanNullable(updates.referenceLabel)
          : existing.referenceLabel;

      if (existing.order === 8 && nextRequiresRef !== true) {
        throw new HttpError(
          400,
          "STAGE8_REFERENCE_REQUIRED",
          "Step 8 (DTE Confirmation) must continue requiring a receipt number",
        );
      }
      if (nextRequiresRef && (!nextRefLabel || !nextRefLabel.trim())) {
        throw new HttpError(
          400,
          "REFERENCE_LABEL_REQUIRED",
          "A reference label is required when reference number entry is enabled",
        );
      }

      const nextLocation = cleanNullable(updates.defaultLocation);
      const nextInstructions = cleanNullable(updates.instructions);

      const saved = await tx.stage.update({
        where: { id: stageId },
        data: {
          ...(updates.name !== undefined ? { name: updates.name } : {}),
          ...(nextLocation !== undefined ? { defaultLocation: nextLocation } : {}),
          ...(nextInstructions !== undefined ? { instructions: nextInstructions } : {}),
          ...(updates.requiresReference !== undefined
            ? { requiresReference: updates.requiresReference }
            : {}),
          ...(updates.referenceLabel !== undefined ? { referenceLabel: nextRefLabel } : {}),
        },
      });

      await writeAdminAudit(tx, {
        action: "STAGE_UPDATED",
        targetType: "STAGE",
        targetId: stageId,
        summary: `Updated Step ${existing.order} (${saved.name})`,
        previousValue: JSON.stringify({
          name: existing.name,
          defaultLocation: existing.defaultLocation,
          instructions: existing.instructions,
          requiresReference: existing.requiresReference,
          referenceLabel: existing.referenceLabel,
        }),
        newValue: JSON.stringify({
          name: saved.name,
          defaultLocation: saved.defaultLocation,
          instructions: saved.instructions,
          requiresReference: saved.requiresReference,
          referenceLabel: saved.referenceLabel,
        }),
        performedById: req.user.id,
      });

      return saved;
    });

    return res.json({ stage: updatedStage });
  } catch (err) {
    return handleRouteError(err, res, next);
  }
});

// 3. Department-specific locations (Stages 3 & 5) and coordinator phones
router.get("/locations", async (req, res, next) => {
  try {
    const [departments, stages, stageLocations, globalSetting] = await Promise.all([
      prisma.department.findMany({
        where: { isActive: true },
        orderBy: [{ name: "asc" }, { id: "asc" }],
        select: { id: true, name: true, code: true, coordinatorPhone: true },
      }),
      prisma.stage.findMany({
        where: { isDepartmentSpecific: true },
        orderBy: { order: "asc" },
        select: { id: true, order: true, name: true },
      }),
      prisma.stageLocation.findMany({
        select: { id: true, stageId: true, departmentId: true, text: true },
      }),
      prisma.setting.findUnique({
        where: { key: "coordinatorPhone" },
        select: { value: true },
      }),
    ]);

    return res.json({
      departments,
      departmentSpecificStages: stages,
      stageLocations,
      globalCoordinatorPhone: globalSetting?.value ?? "To be confirmed",
    });
  } catch (err) {
    return next(err);
  }
});

router.put("/stage-locations", async (req, res, next) => {
  const parsed = stageLocationPutSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid location input");
  }

  const { stageId, departmentId, text } = parsed.data;
  try {
    const saved = await prisma.$transaction(async (tx) => {
      const [stage, dept, existing] = await Promise.all([
        tx.stage.findUnique({ where: { id: stageId }, select: { id: true, order: true, name: true, isDepartmentSpecific: true } }),
        tx.department.findUnique({ where: { id: departmentId }, select: { id: true, name: true } }),
        tx.stageLocation.findUnique({
          where: { stageId_departmentId: { stageId, departmentId } },
        }),
      ]);

      if (!stage) throw new HttpError(404, "STAGE_NOT_FOUND", "Stage not found");
      if (!stage.isDepartmentSpecific) {
        throw new HttpError(
          400,
          "STAGE_NOT_DEPT_SPECIFIC",
          "Department locations apply only to department-specific stages (Steps 3 and 5)",
        );
      }
      if (!dept) throw new HttpError(404, "DEPARTMENT_NOT_FOUND", "Department not found");

      const upserted = await tx.stageLocation.upsert({
        where: { stageId_departmentId: { stageId, departmentId } },
        update: { text },
        create: { stageId, departmentId, text },
      });

      await writeAdminAudit(tx, {
        action: "STAGE_LOCATION_UPDATED",
        targetType: "STAGE_LOCATION",
        targetId: `${stageId}:${departmentId}`,
        summary: `Updated Step ${stage.order} location for ${dept.name}`,
        previousValue: existing?.text ?? null,
        newValue: text,
        performedById: req.user.id,
      });

      return upserted;
    });

    return res.json({ stageLocation: saved });
  } catch (err) {
    return handleRouteError(err, res, next);
  }
});

router.patch("/departments/:departmentId/coordinator-phone", async (req, res, next) => {
  const departmentId = parsePositiveId(req.params.departmentId);
  if (!departmentId) {
    return sendError(res, 400, "INVALID_DEPARTMENT_ID", "Valid departmentId is required");
  }

  const parsed = deptPhonePatchSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return sendError(res, 400, "VALIDATION_ERROR", "Valid coordinatorPhone string or null is required");
  }

  const nextPhone = parsed.data.coordinatorPhone === "" ? null : parsed.data.coordinatorPhone;
  try {
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.department.findUnique({ where: { id: departmentId } });
      if (!existing) throw new HttpError(404, "DEPARTMENT_NOT_FOUND", "Department not found");

      const saved = await tx.department.update({
        where: { id: departmentId },
        data: { coordinatorPhone: nextPhone },
        select: { id: true, name: true, code: true, coordinatorPhone: true },
      });

      await writeAdminAudit(tx, {
        action: "COORDINATOR_PHONE_UPDATED",
        targetType: "DEPARTMENT",
        targetId: departmentId,
        summary: `Updated coordinator phone for ${existing.name}`,
        previousValue: existing.coordinatorPhone,
        newValue: saved.coordinatorPhone,
        performedById: req.user.id,
      });

      return saved;
    });

    return res.json({ department: updated });
  } catch (err) {
    return handleRouteError(err, res, next);
  }
});

router.patch("/settings/coordinator-phone", async (req, res, next) => {
  const parsed = globalPhonePatchSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return sendError(res, 400, "VALIDATION_ERROR", "Non-empty fallback phone value is required");
  }

  const { value } = parsed.data;
  try {
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.setting.findUnique({ where: { key: "coordinatorPhone" } });
      const saved = await tx.setting.upsert({
        where: { key: "coordinatorPhone" },
        update: { value },
        create: { key: "coordinatorPhone", value },
      });

      await writeAdminAudit(tx, {
        action: "GLOBAL_SETTING_UPDATED",
        targetType: "SETTING",
        targetId: "coordinatorPhone",
        summary: "Updated global fallback coordinator phone",
        previousValue: existing?.value ?? null,
        newValue: saved.value,
        performedById: req.user.id,
      });

      return saved;
    });

    return res.json({ setting: updated });
  } catch (err) {
    return handleRouteError(err, res, next);
  }
});

// 4. Categories & document checklists (deactivate only; no DELETE endpoints)
router.get("/manage/categories", async (req, res, next) => {
  try {
    const categories = await prisma.admissionCategory.findMany({
      orderBy: [{ isActive: "desc" }, { id: "asc" }],
      include: {
        _count: { select: { students: true, journeys: true } },
        documents: {
          select: {
            documentId: true,
            isConditionalOverride: true,
            noteOverride: true,
          },
        },
      },
    });
    return res.json({
      categories: categories.map((cat) => ({
        id: cat.id,
        name: cat.name,
        isActive: cat.isActive,
        studentCount: cat._count.students,
        journeyCount: cat._count.journeys,
        documents: cat.documents,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

router.post("/categories", async (req, res, next) => {
  const parsed = categoryCreateSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "Valid category name required");
  }

  const { name } = parsed.data;
  try {
    const created = await prisma.$transaction(async (tx) => {
      const dup = await tx.admissionCategory.findFirst({
        where: { name: { equals: name, mode: "insensitive" } },
        select: { id: true },
      });
      if (dup) throw new HttpError(409, "CATEGORY_EXISTS", "A category with this name already exists");

      const saved = await tx.admissionCategory.create({
        data: { name, isActive: true },
      });

      await writeAdminAudit(tx, {
        action: "CATEGORY_CREATED",
        targetType: "CATEGORY",
        targetId: saved.id,
        summary: `Created admission category "${saved.name}"`,
        newValue: saved.name,
        performedById: req.user.id,
      });

      return saved;
    });

    return res.status(201).json({ category: created });
  } catch (err) {
    return handleRouteError(err, res, next);
  }
});

router.patch("/categories/:categoryId", async (req, res, next) => {
  const categoryId = parsePositiveId(req.params.categoryId);
  if (!categoryId) {
    return sendError(res, 400, "INVALID_CATEGORY_ID", "Valid categoryId is required");
  }

  const parsed = categoryPatchSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid category update");
  }

  const updates = parsed.data;
  try {
    const saved = await prisma.$transaction(async (tx) => {
      const existing = await tx.admissionCategory.findUnique({ where: { id: categoryId } });
      if (!existing) throw new HttpError(404, "CATEGORY_NOT_FOUND", "Admission category not found");

      if (updates.name && updates.name.toLowerCase() !== existing.name.toLowerCase()) {
        const dup = await tx.admissionCategory.findFirst({
          where: {
            id: { not: categoryId },
            name: { equals: updates.name, mode: "insensitive" },
          },
          select: { id: true },
        });
        if (dup) throw new HttpError(409, "CATEGORY_EXISTS", "A category with this name already exists");
      }

      const next = await tx.admissionCategory.update({
        where: { id: categoryId },
        data: {
          ...(updates.name !== undefined ? { name: updates.name } : {}),
          ...(updates.isActive !== undefined ? { isActive: updates.isActive } : {}),
        },
      });

      await writeAdminAudit(tx, {
        action:
          updates.isActive !== undefined && updates.isActive !== existing.isActive
            ? updates.isActive
              ? "CATEGORY_ACTIVATED"
              : "CATEGORY_DEACTIVATED"
            : "CATEGORY_UPDATED",
        targetType: "CATEGORY",
        targetId: categoryId,
        summary: `Updated admission category "${next.name}" (${next.isActive ? "active" : "inactive"})`,
        previousValue: JSON.stringify({ name: existing.name, isActive: existing.isActive }),
        newValue: JSON.stringify({ name: next.name, isActive: next.isActive }),
        performedById: req.user.id,
      });

      return next;
    });

    return res.json({ category: saved });
  } catch (err) {
    return handleRouteError(err, res, next);
  }
});

router.get("/documents", async (req, res, next) => {
  try {
    const documents = await prisma.documentItem.findMany({
      orderBy: [{ kind: "asc" }, { sortOrder: "asc" }, { id: "asc" }],
      include: {
        categories: {
          select: {
            categoryId: true,
            isConditionalOverride: true,
            noteOverride: true,
          },
        },
      },
    });
    return res.json({ documents });
  } catch (err) {
    return next(err);
  }
});

router.post("/documents", async (req, res, next) => {
  const parsed = documentCreateSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid document item");
  }

  const { name, kind, appliesToAll, isConditional, note = null, sortOrder } = parsed.data;
  const cleanNote = note === "" ? null : note;

  try {
    const created = await prisma.$transaction(async (tx) => {
      const dup = await tx.documentItem.findFirst({
        where: {
          kind,
          name: { equals: name, mode: "insensitive" },
        },
        select: { id: true },
      });
      if (dup) {
        throw new HttpError(
          409,
          "DOCUMENT_EXISTS",
          `A ${kind.toLowerCase()} document with this name already exists`,
        );
      }

      const saved = await tx.documentItem.create({
        data: {
          name,
          kind,
          appliesToAll,
          isConditional,
          note: cleanNote,
          sortOrder,
          isActive: true,
        },
      });

      await writeAdminAudit(tx, {
        action: "DOCUMENT_CREATED",
        targetType: "DOCUMENT_ITEM",
        targetId: saved.id,
        summary: `Created ${saved.kind.toLowerCase()} document "${saved.name}"`,
        newValue: JSON.stringify({
          name: saved.name,
          kind: saved.kind,
          appliesToAll: saved.appliesToAll,
          isConditional: saved.isConditional,
          note: saved.note,
          sortOrder: saved.sortOrder,
        }),
        performedById: req.user.id,
      });

      return saved;
    });

    return res.status(201).json({ document: created });
  } catch (err) {
    return handleRouteError(err, res, next);
  }
});

router.patch("/documents/:documentId", async (req, res, next) => {
  const documentId = parsePositiveId(req.params.documentId);
  if (!documentId) {
    return sendError(res, 400, "INVALID_DOCUMENT_ID", "Valid documentId is required");
  }

  const parsed = documentPatchSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid document update");
  }

  const updates = parsed.data;
  try {
    const saved = await prisma.$transaction(async (tx) => {
      const existing = await tx.documentItem.findUnique({ where: { id: documentId } });
      if (!existing) throw new HttpError(404, "DOCUMENT_NOT_FOUND", "Document item not found");

      const nextName = updates.name ?? existing.name;
      const nextKind = updates.kind ?? existing.kind;
      if (
        nextName.toLowerCase() !== existing.name.toLowerCase() ||
        nextKind !== existing.kind
      ) {
        const dup = await tx.documentItem.findFirst({
          where: {
            id: { not: documentId },
            kind: nextKind,
            name: { equals: nextName, mode: "insensitive" },
          },
          select: { id: true },
        });
        if (dup) {
          throw new HttpError(
            409,
            "DOCUMENT_EXISTS",
            `A ${nextKind.toLowerCase()} document with this name already exists`,
          );
        }
      }

      const cleanNote =
        updates.note === undefined ? undefined : updates.note === "" ? null : updates.note;

      const next = await tx.documentItem.update({
        where: { id: documentId },
        data: {
          ...(updates.name !== undefined ? { name: updates.name } : {}),
          ...(updates.kind !== undefined ? { kind: updates.kind } : {}),
          ...(updates.appliesToAll !== undefined ? { appliesToAll: updates.appliesToAll } : {}),
          ...(updates.isConditional !== undefined ? { isConditional: updates.isConditional } : {}),
          ...(cleanNote !== undefined ? { note: cleanNote } : {}),
          ...(updates.sortOrder !== undefined ? { sortOrder: updates.sortOrder } : {}),
          ...(updates.isActive !== undefined ? { isActive: updates.isActive } : {}),
        },
      });

      await writeAdminAudit(tx, {
        action:
          updates.isActive !== undefined && updates.isActive !== existing.isActive
            ? updates.isActive
              ? "DOCUMENT_ACTIVATED"
              : "DOCUMENT_DEACTIVATED"
            : "DOCUMENT_UPDATED",
        targetType: "DOCUMENT_ITEM",
        targetId: documentId,
        summary: `Updated ${next.kind.toLowerCase()} document "${next.name}" (${next.isActive ? "active" : "inactive"})`,
        previousValue: JSON.stringify({
          name: existing.name,
          kind: existing.kind,
          appliesToAll: existing.appliesToAll,
          isConditional: existing.isConditional,
          note: existing.note,
          sortOrder: existing.sortOrder,
          isActive: existing.isActive,
        }),
        newValue: JSON.stringify({
          name: next.name,
          kind: next.kind,
          appliesToAll: next.appliesToAll,
          isConditional: next.isConditional,
          note: next.note,
          sortOrder: next.sortOrder,
          isActive: next.isActive,
        }),
        performedById: req.user.id,
      });

      return next;
    });

    return res.json({ document: saved });
  } catch (err) {
    return handleRouteError(err, res, next);
  }
});

router.put("/categories/:categoryId/documents", async (req, res, next) => {
  const categoryId = parsePositiveId(req.params.categoryId);
  if (!categoryId) {
    return sendError(res, 400, "INVALID_CATEGORY_ID", "Valid categoryId is required");
  }

  const parsed = categoryDocsPutSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid category documents");
  }

  const { items } = parsed.data;
  try {
    const updatedLinks = await prisma.$transaction(async (tx) => {
      const cat = await tx.admissionCategory.findUnique({ where: { id: categoryId } });
      if (!cat) throw new HttpError(404, "CATEGORY_NOT_FOUND", "Admission category not found");

      const docIds = [...new Set(items.map((i) => i.documentId))];
      if (docIds.length !== items.length) {
        throw new HttpError(400, "DUPLICATE_DOCUMENT", "Duplicate documentId in category mapping");
      }

      if (docIds.length > 0) {
        const existingDocs = await tx.documentItem.findMany({
          where: { id: { in: docIds } },
          select: { id: true },
        });
        if (existingDocs.length !== docIds.length) {
          throw new HttpError(400, "INVALID_DOCUMENT", "One or more document IDs do not exist");
        }
      }

      const prevLinks = await tx.categoryDocument.findMany({
        where: { categoryId },
        orderBy: { documentId: "asc" },
      });

      await tx.categoryDocument.deleteMany({ where: { categoryId } });
      if (items.length > 0) {
        await tx.categoryDocument.createMany({
          data: items.map((item) => ({
            categoryId,
            documentId: item.documentId,
            isConditionalOverride: item.isConditionalOverride ?? null,
            noteOverride:
              item.noteOverride === undefined || item.noteOverride === ""
                ? null
                : item.noteOverride,
          })),
        });
      }

      const nextLinks = await tx.categoryDocument.findMany({
        where: { categoryId },
        orderBy: { documentId: "asc" },
      });

      await writeAdminAudit(tx, {
        action: "CATEGORY_DOCUMENTS_UPDATED",
        targetType: "CATEGORY",
        targetId: categoryId,
        summary: `Updated checklist mappings for category "${cat.name}" (${nextLinks.length} items)`,
        previousValue: JSON.stringify(prevLinks.map((l) => l.documentId)),
        newValue: JSON.stringify(nextLinks.map((l) => l.documentId)),
        performedById: req.user.id,
      });

      return nextLinks;
    });

    return res.json({ categoryId, documents: updatedLinks });
  } catch (err) {
    return handleRouteError(err, res, next);
  }
});

// 5. Admin management audit feed
router.get("/audit-logs", async (req, res, next) => {
  const page = parsePositiveId(req.query.page) || 1;
  const rawSize = parsePositiveId(req.query.pageSize) || 20;
  const pageSize = Math.min(100, rawSize);

  try {
    const [rows, total] = await Promise.all([
      prisma.adminAuditLog.findMany({
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          action: true,
          targetType: true,
          targetId: true,
          summary: true,
          previousValue: true,
          newValue: true,
          createdAt: true,
          performedBy: { select: { id: true, name: true } },
        },
      }),
      prisma.adminAuditLog.count(),
    ]);

    return res.json({ rows, total, page, pageSize });
  } catch (err) {
    return next(err);
  }
});

export default router;
