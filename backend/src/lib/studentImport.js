import path from "node:path";
import { parse as parseCsv } from "csv-parse/sync";
import { readSheet } from "read-excel-file/node";
import { z } from "zod";
import { isValidCapNumber, normalizeCapNumber } from "./capNumber.js";

export const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 5000;

const REQUIRED_COLUMNS = [
  { key: "name", label: "Student Name" },
  { key: "capNumber", label: "CAP Admission Number" },
  { key: "course", label: "Course" },
  { key: "branch", label: "Branch" },
  { key: "category", label: "Category" },
  { key: "admissionRound", label: "Admission Round" },
  { key: "mobile", label: "Mobile Number" },
  { key: "email", label: "Email ID" },
];

const emailSchema = z.string().trim().toLowerCase().email();

export class ImportValidationError extends Error {
  constructor(statusCode, code, message, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

function normalizeSpace(value) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

function cellToString(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return "";
    if (Math.trunc(value) === value) return String(Math.trunc(value));
    return String(value).trim();
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  return String(value).trim();
}

function normalizeMobile(rawValue) {
  const compact = cellToString(rawValue).replace(/[\s\-().]/g, "");
  const match = /^(?:\+?91)?(\d{10})$/.exec(compact);
  return match ? match[1] : null;
}

function normalizeLookupKey(value) {
  return normalizeSpace(value).toLowerCase();
}

async function extractSpreadsheetRows(buffer, originalName) {
  const ext = path.extname(String(originalName || "")).toLowerCase();
  if (ext !== ".csv" && ext !== ".xlsx") {
    throw new ImportValidationError(
      400,
      "INVALID_FILE_TYPE",
      "Only .csv and .xlsx files are supported.",
    );
  }

  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new ImportValidationError(400, "EMPTY_FILE", "The uploaded file is empty.");
  }

  if (buffer.length > MAX_IMPORT_FILE_BYTES) {
    throw new ImportValidationError(
      413,
      "FILE_TOO_LARGE",
      "File exceeds the 5 MB upload limit.",
    );
  }

  let rawGrid;
  if (ext === ".csv") {
    if (buffer.includes(0)) {
      throw new ImportValidationError(
        400,
        "PARSE_ERROR",
        "CSV file appears to contain binary data.",
      );
    }
    try {
      const text = buffer.toString("utf8");
      rawGrid = parseCsv(text, {
        bom: true,
        relax_column_count: true,
        skip_empty_lines: false,
        max_record_size: 16 * 1024,
      });
    } catch {
      throw new ImportValidationError(
        400,
        "PARSE_ERROR",
        "Could not parse CSV file. Check quotes and delimiters.",
      );
    }
  } else {
    // Minimal ZIP signature check before passing untrusted bytes to .xlsx XML extraction.
    if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
      throw new ImportValidationError(
        400,
        "PARSE_ERROR",
        "Invalid .xlsx file format.",
      );
    }
    try {
      rawGrid = await readSheet(buffer);
    } catch {
      throw new ImportValidationError(
        400,
        "PARSE_ERROR",
        "Could not read .xlsx spreadsheet. Ensure the first sheet is valid.",
      );
    }
  }

  if (!Array.isArray(rawGrid) || rawGrid.length === 0) {
    throw new ImportValidationError(
      400,
      "EMPTY_FILE",
      "The uploaded file contains no header row.",
    );
  }

  const headerRow = rawGrid[0].map((cell) => normalizeLookupKey(cellToString(cell)));
  const columnIndex = {};
  const missingHeaders = [];

  for (const col of REQUIRED_COLUMNS) {
    const idx = headerRow.indexOf(col.label.toLowerCase());
    if (idx === -1) {
      missingHeaders.push(col.label);
    } else {
      columnIndex[col.key] = idx;
    }
  }

  if (missingHeaders.length > 0) {
    throw new ImportValidationError(
      400,
      "MISSING_HEADERS",
      `Missing required column(s): ${missingHeaders.join(", ")}.`,
      { missingHeaders },
    );
  }

  const dataRows = [];
  for (let i = 1; i < rawGrid.length; i += 1) {
    const row = Array.isArray(rawGrid[i]) ? rawGrid[i] : [];
    const values = {};
    let hasAnyValue = false;
    for (const col of REQUIRED_COLUMNS) {
      const str = cellToString(row[columnIndex[col.key]]);
      if (str !== "") hasAnyValue = true;
      values[col.key] = str;
    }
    if (!hasAnyValue) continue;
    dataRows.push({ rowNumber: i + 1, values });
    if (dataRows.length > MAX_IMPORT_ROWS) {
      throw new ImportValidationError(
        400,
        "TOO_MANY_ROWS",
        `File exceeds the maximum limit of ${MAX_IMPORT_ROWS.toLocaleString()} student rows.`,
      );
    }
  }

  if (dataRows.length === 0) {
    throw new ImportValidationError(
      400,
      "EMPTY_FILE",
      "The uploaded file contains headers but no student rows.",
    );
  }

  return dataRows;
}

export async function parseAndValidateStudentImport(prisma, { buffer, originalName }) {
  const dataRows = await extractSpreadsheetRows(buffer, originalName);

  const [departments, categories] = await Promise.all([
    prisma.department.findMany({ select: { id: true, name: true, code: true } }),
    prisma.admissionCategory.findMany({ select: { id: true, name: true, isActive: true } }),
  ]);

  const deptMap = new Map();
  for (const d of departments) {
    deptMap.set(normalizeLookupKey(d.name), d.id);
    deptMap.set(normalizeLookupKey(d.code), d.id);
  }

  const categoryMap = new Map();
  for (const c of categories) {
    categoryMap.set(normalizeLookupKey(c.name), c);
  }

  const errors = [];
  const validRows = [];
  const seenCaps = new Map();

  for (const { rowNumber, values } of dataRows) {
    const rowErrors = [];

    const name = normalizeSpace(values.name);
    if (!name || name.length > 150) {
      rowErrors.push({
        field: "Student Name",
        message: !name
          ? "Student Name is required."
          : "Student Name must be at most 150 characters.",
      });
    }

    const capNumber = normalizeCapNumber(values.capNumber);
    if (!capNumber) {
      rowErrors.push({
        field: "CAP Admission Number",
        message: "CAP Admission Number is required.",
      });
    } else if (!isValidCapNumber(capNumber)) {
      rowErrors.push({
        field: "CAP Admission Number",
        message: "CAP Admission Number must be 6 to 20 letters or digits.",
      });
    } else if (seenCaps.has(capNumber)) {
      rowErrors.push({
        field: "CAP Admission Number",
        message: `Duplicate CAP number inside file (first seen at row ${seenCaps.get(capNumber)}).`,
      });
    } else {
      seenCaps.set(capNumber, rowNumber);
    }

    const course = normalizeSpace(values.course);
    if (!course || course.length > 150) {
      rowErrors.push({
        field: "Course",
        message: !course ? "Course is required." : "Course must be at most 150 characters.",
      });
    }

    const branchRaw = normalizeSpace(values.branch);
    const departmentId = branchRaw ? deptMap.get(normalizeLookupKey(branchRaw)) : undefined;
    if (!branchRaw) {
      rowErrors.push({ field: "Branch", message: "Branch is required." });
    } else if (!departmentId) {
      rowErrors.push({
        field: "Branch",
        message: `Unknown branch "${branchRaw}".`,
      });
    }

    const categoryRaw = normalizeSpace(values.category);
    const categoryRecord = categoryRaw
      ? categoryMap.get(normalizeLookupKey(categoryRaw))
      : undefined;
    if (!categoryRaw) {
      rowErrors.push({ field: "Category", message: "Category is required." });
    } else if (!categoryRecord) {
      rowErrors.push({
        field: "Category",
        message: `Unknown category "${categoryRaw}".`,
      });
    } else if (!categoryRecord.isActive) {
      rowErrors.push({
        field: "Category",
        message: `Category "${categoryRecord.name}" is inactive.`,
      });
    }

    const admissionRound = normalizeSpace(values.admissionRound);
    if (!admissionRound || admissionRound.length > 100) {
      rowErrors.push({
        field: "Admission Round",
        message: !admissionRound
          ? "Admission Round is required."
          : "Admission Round must be at most 100 characters.",
      });
    }

    const mobile = normalizeMobile(values.mobile);
    if (!values.mobile) {
      rowErrors.push({ field: "Mobile Number", message: "Mobile Number is required." });
    } else if (!mobile) {
      rowErrors.push({
        field: "Mobile Number",
        message: "Mobile Number must be 10 digits (optional +91 or 91 prefix).",
      });
    }

    const emailParsed = emailSchema.safeParse(values.email);
    if (!values.email) {
      rowErrors.push({ field: "Email ID", message: "Email ID is required." });
    } else if (!emailParsed.success || emailParsed.data.length > 150) {
      rowErrors.push({ field: "Email ID", message: "Email ID must be a valid email address." });
    }

    if (rowErrors.length > 0) {
      for (const re of rowErrors) {
        errors.push({
          rowNumber,
          field: re.field,
          message: re.message,
        });
      }
      continue;
    }

    validRows.push({
      rowNumber,
      name,
      capNumber,
      course,
      departmentId,
      categoryId: categoryRecord.id,
      admissionRound,
      mobile,
      email: emailParsed.data,
    });
  }

  const validCaps = validRows.map((r) => r.capNumber);
  const existingStudents =
    validCaps.length > 0
      ? await prisma.admittedStudent.findMany({
          where: { capNumber: { in: validCaps } },
          select: {
            id: true,
            capNumber: true,
            journey: { select: { id: true, trackingId: true } },
          },
        })
      : [];

  const existingByCap = new Map(existingStudents.map((s) => [s.capNumber, s]));
  const conflicts = [];
  let newCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;

  for (const row of validRows) {
    const existing = existingByCap.get(row.capNumber);
    if (existing?.journey) {
      skippedCount += 1;
      conflicts.push({
        rowNumber: row.rowNumber,
        trackingId: existing.journey.trackingId,
        reason:
          "Student already has an admission journey; CAP, category, and stage progress are locked.",
      });
    } else if (existing) {
      updatedCount += 1;
    } else {
      newCount += 1;
    }
  }

  const errorRowCount = new Set(errors.map((e) => e.rowNumber)).size;

  return {
    totalRows: dataRows.length,
    summary: {
      totalRows: dataRows.length,
      newCount,
      updatedCount,
      skippedCount,
      errorCount: errors.length,
      errorRows: errorRowCount,
    },
    canConfirm: errors.length === 0 && (newCount > 0 || updatedCount > 0),
    errors,
    conflicts,
    validRows,
  };
}
