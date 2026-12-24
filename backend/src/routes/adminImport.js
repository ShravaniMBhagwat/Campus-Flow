import { Router } from "express";
import multer from "multer";
import { prisma } from "../lib/prisma.js";
import {
  ImportValidationError,
  MAX_IMPORT_FILE_BYTES,
  parseAndValidateStudentImport,
} from "../lib/studentImport.js";
import { authenticate } from "../middleware/authenticate.js";
import { adminImportRateLimiter } from "../middleware/rateLimiters.js";
import { requireRole } from "../middleware/requireRole.js";

const router = Router();

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
router.use(authenticate, adminImportRateLimiter, requireRole("ADMIN"));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMPORT_FILE_BYTES,
    files: 1,
    fields: 5,
    fieldSize: 64 * 1024,
  },
});

function handleSingleFileUpload(req, res, next) {
  upload.single("file")(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({
          error: {
            code: "FILE_TOO_LARGE",
            message: "File exceeds the 5 MB upload limit.",
          },
        });
      }
      return res.status(400).json({
        error: {
          code: "UPLOAD_ERROR",
          message: err.message || "Invalid file upload.",
        },
      });
    }
    return next(err);
  });
}

function sendImportError(res, err, next) {
  if (err instanceof ImportValidationError) {
    return res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    });
  }
  return next(err);
}

// Step 1: Dry-run preview (validates everything in memory, writes nothing to DB)
router.post("/students/import/preview", handleSingleFileUpload, async (req, res, next) => {
  if (!req.file) {
    return res.status(400).json({
      error: { code: "FILE_REQUIRED", message: "Please upload a .csv or .xlsx file." },
    });
  }

  try {
    const result = await parseAndValidateStudentImport(prisma, {
      buffer: req.file.buffer,
      originalName: req.file.originalname,
    });

    return res.json({
      summary: result.summary,
      canConfirm: result.canConfirm,
      errors: result.errors,
      conflicts: result.conflicts,
    });
  } catch (err) {
    return sendImportError(res, err, next);
  }
});

// Step 2: Confirmed all-or-nothing import inside ONE transaction
router.post("/students/import", handleSingleFileUpload, async (req, res, next) => {
  if (!req.file) {
    return res.status(400).json({
      error: { code: "FILE_REQUIRED", message: "Please upload a .csv or .xlsx file." },
    });
  }

  try {
    const validated = await parseAndValidateStudentImport(prisma, {
      buffer: req.file.buffer,
      originalName: req.file.originalname,
    });

    if (validated.errors.length > 0) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_FAILED",
          message: "Fix all validation errors before confirming import.",
        },
        summary: validated.summary,
        errors: validated.errors,
        conflicts: validated.conflicts,
      });
    }

    const validCaps = validated.validRows.map((r) => r.capNumber);

    const outcome = await prisma.$transaction(
      async (tx) => {
        // Re-check inside the transaction so journeys started after preview are protected.
        const existingStudents =
          validCaps.length > 0
            ? await tx.admittedStudent.findMany({
                where: { capNumber: { in: validCaps } },
                select: {
                  id: true,
                  capNumber: true,
                  journey: { select: { id: true, trackingId: true } },
                },
              })
            : [];

        const existingByCap = new Map(existingStudents.map((s) => [s.capNumber, s]));
        const toCreate = [];
        const toUpdate = [];
        const conflicts = [];

        for (const row of validated.validRows) {
          const existing = existingByCap.get(row.capNumber);
          if (existing?.journey) {
            conflicts.push({
              rowNumber: row.rowNumber,
              trackingId: existing.journey.trackingId,
              reason:
                "Student already has an admission journey; CAP, category, and stage progress are locked.",
            });
          } else if (existing) {
            toUpdate.push({
              id: existing.id,
              name: row.name,
              course: row.course ?? null,
              departmentId: row.departmentId,
              categoryId: row.categoryId,
              admissionRound: row.admissionRound,
              mobile: row.mobile,
              email: row.email,
              admissionCategory: row.admissionCategory ?? null,
              meritNo: row.meritNo ?? null,
              meritPercent: row.meritPercent ?? null,
              gender: row.gender ?? null,
              technical: row.technical ?? null,
              deptCode: row.deptCode ?? null,
            });
          } else {
            toCreate.push({
              name: row.name,
              capNumber: row.capNumber,
              course: row.course ?? "",
              departmentId: row.departmentId,
              categoryId: row.categoryId,
              admissionRound: row.admissionRound,
              mobile: row.mobile,
              email: row.email,
              admissionCategory: row.admissionCategory ?? null,
              meritNo: row.meritNo ?? null,
              meritPercent: row.meritPercent ?? null,
              gender: row.gender ?? null,
              technical: row.technical ?? null,
              deptCode: row.deptCode ?? null,
            });
          }
        }

        if (toCreate.length > 0) {
          await tx.admittedStudent.createMany({ data: toCreate });
        }

        if (toUpdate.length > 0) {
          // Single parameterized bulk update preserves failedVerifyCount, lockedUntil, capNumber,
          // and any existing optional field when the uploaded file omits that column or leaves it blank.
          const updateJson = JSON.stringify(toUpdate);
          await tx.$executeRaw`
            UPDATE "AdmittedStudent" AS s
            SET
              name = v.name,
              course = COALESCE(v.course, s.course),
              "departmentId" = v."departmentId",
              "categoryId" = v."categoryId",
              "admissionRound" = v."admissionRound",
              mobile = v.mobile,
              email = v.email,
              "admissionCategory" = COALESCE(v."admissionCategory", s."admissionCategory"),
              "meritNo" = COALESCE(v."meritNo", s."meritNo"),
              "meritPercent" = COALESCE(v."meritPercent", s."meritPercent"),
              gender = COALESCE(v.gender, s.gender),
              technical = COALESCE(v.technical, s.technical),
              "deptCode" = COALESCE(v."deptCode", s."deptCode"),
              "importedAt" = NOW()
            FROM jsonb_to_recordset(${updateJson}::jsonb) AS v(
              id int,
              name text,
              course text,
              "departmentId" int,
              "categoryId" int,
              "admissionRound" text,
              mobile text,
              email text,
              "admissionCategory" text,
              "meritNo" int,
              "meritPercent" numeric(6,2),
              gender text,
              technical text,
              "deptCode" text
            )
            WHERE s.id = v.id
              AND NOT EXISTS (
                SELECT 1 FROM "Journey" j WHERE j."admittedStudentId" = s.id
              )
          `;
        }

        const summary = {
          totalRows: validated.totalRows,
          newCount: toCreate.length,
          updatedCount: toUpdate.length,
          skippedCount: conflicts.length,
          errorCount: 0,
          errorRows: 0,
        };

        await tx.adminAuditLog.create({
          data: {
            action: "STUDENTS_IMPORTED",
            targetType: "AdmittedStudent",
            targetId: "batch",
            summary: `Imported students: ${summary.newCount} new, ${summary.updatedCount} updated, ${summary.skippedCount} skipped`,
            previousValue: null,
            newValue: JSON.stringify({
              totalRows: summary.totalRows,
              newCount: summary.newCount,
              updatedCount: summary.updatedCount,
              skippedCount: summary.skippedCount,
              errorCount: 0,
            }),
            performedById: req.user.id,
          },
        });

        return { summary, conflicts };
      },
      { maxWait: 10000, timeout: 45000 },
    );

    return res.json({
      summary: outcome.summary,
      conflicts: outcome.conflicts,
    });
  } catch (err) {
    return sendImportError(res, err, next);
  }
});

export default router;
