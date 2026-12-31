import path from "node:path";
import { parse as parseCsv } from "csv-parse/sync";
import { readSheet } from "read-excel-file/node";
import { z } from "zod";
import { isValidCapNumber, normalizeCapNumber } from "./capNumber.js";

export const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 5000;

const STANDARD_REQUIRED_COLUMNS = [
  { key: "name", label: "Student Name" },
  { key: "capNumber", label: "CAP Admission Number" },
  { key: "course", label: "Course" },
  { key: "branch", label: "Branch" },
  { key: "category", label: "Category" },
  { key: "admissionRound", label: "Admission Round" },
  { key: "mobile", label: "Mobile Number" },
  { key: "email", label: "Email ID" },
];

const MERIT_REQUIRED_COLUMNS = [
  { key: "capNumber", label: "Application ID" },
  { key: "name", label: "Name of the Candidate" },
  { key: "category", label: "Category" },
  { key: "branch", label: "Department" },
  { key: "admissionRound", label: "Admission Round" },
  { key: "mobile", label: "Mobile Number" },
  { key: "email", label: "Email ID" },
];

const HEADER_ALIASES = {
  // Standard 8-column headers
  "student name": "name",
  "cap admission number": "capNumber",
  course: "course",
  branch: "branch",
  category: "category",
  "admission round": "admissionRound",
  "mobile number": "mobile",
  "email id": "email",
  // Merit-list headers
  "application id": "capNumber",
  "name of the candidate": "name",
  department: "branch",
  meritno: "meritNo",
  "merit no": "meritNo",
  "merit %": "meritPercent",
  "merit percent": "meritPercent",
  gender: "gender",
  technical: "technical",
  seattype: "admissionCategory",
  "seat type": "admissionCategory",
  "admission category": "admissionCategory",
  "dept code": "deptCode",
  "department code": "deptCode",
};

const ALL_COLUMN_KEYS = [
  "name",
  "capNumber",
  "course",
  "branch",
  "category",
  "admissionRound",
  "mobile",
  "email",
  "admissionCategory",
  "meritNo",
  "meritPercent",
  "gender",
  "technical",
  "deptCode",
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

function normalizeDepartmentKey(value) {
  return normalizeSpace(value)
    .toLowerCase()
    .replace(/\s*&\s*/g, " and ");
}

const LEGACY_DEPARTMENT_CODES = new Map([
  ["electrical engineering", "ee"],
  ["electrical", "ee"],
  ["elec", "ee"],
  ["chemical engineering", "ch"],
  ["chemical", "ch"],
  ["chem", "ch"],
  ["computer engineering", "cm"],
  ["computer", "cm"],
  ["comp", "cm"],
  ["civil engineering", "ce"],
  ["civil", "ce"],
  ["information technology", "if"],
  ["it", "if"],
  ["artificial intelligence and data science", "an"],
  ["ai and data science", "an"],
  ["aids", "an"],
]);

function resolveDepartmentId(deptMap, rawDepartment) {
  const norm = normalizeDepartmentKey(rawDepartment);
  if (!norm) return undefined;
  const direct = deptMap.get(norm);
  if (direct) return direct;
  const legacyCode = LEGACY_DEPARTMENT_CODES.get(norm);
  if (legacyCode && deptMap.has(legacyCode)) {
    return deptMap.get(legacyCode);
  }
  if (norm.endsWith(" engineering")) {
    const withoutEng = norm.slice(0, -" engineering".length).trim();
    return deptMap.get(withoutEng) ?? deptMap.get(`${withoutEng} department`);
  }
  return undefined;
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
  for (let idx = 0; idx < headerRow.length; idx += 1) {
    const key = HEADER_ALIASES[headerRow[idx]];
    if (key && columnIndex[key] === undefined) {
      columnIndex[key] = idx;
    }
  }

  const isMeritLayout =
    headerRow.includes("application id") ||
    headerRow.includes("name of the candidate") ||
    headerRow.includes("department");

  const requiredCols = isMeritLayout ? MERIT_REQUIRED_COLUMNS : STANDARD_REQUIRED_COLUMNS;
  const missingHeaders = [];
  for (const col of requiredCols) {
    if (columnIndex[col.key] === undefined) {
      missingHeaders.push(col.label);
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
    for (const key of ALL_COLUMN_KEYS) {
      if (columnIndex[key] === undefined) continue;
      const str = cellToString(row[columnIndex[key]]);
      if (str !== "") hasAnyValue = true;
      values[key] = str;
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

  return { dataRows, isMeritLayout };
}

export async function parseAndValidateStudentImport(prisma, { buffer, originalName }) {
  const { dataRows, isMeritLayout } = await extractSpreadsheetRows(buffer, originalName);

  const [departments, categories] = await Promise.all([
    prisma.department.findMany({ select: { id: true, name: true, code: true } }),
    prisma.admissionCategory.findMany({ select: { id: true, name: true, isActive: true } }),
  ]);

  const deptMap = new Map();
  for (const d of departments) {
    deptMap.set(normalizeDepartmentKey(d.name), d.id);
    deptMap.set(normalizeDepartmentKey(d.code), d.id);
  }

  const categoryMap = new Map();
  for (const c of categories) {
    categoryMap.set(normalizeLookupKey(c.name), c);
  }

  const errors = [];
  const validRows = [];
  const seenCaps = new Map();

  const labels = {
    name: isMeritLayout ? "Name of the Candidate" : "Student Name",
    capNumber: isMeritLayout ? "Application ID" : "CAP Admission Number",
    branch: isMeritLayout ? "Department" : "Branch",
  };

  for (const { rowNumber, values } of dataRows) {
    const rowErrors = [];

    const name = normalizeSpace(values.name);
    if (!name || name.length > 150) {
      rowErrors.push({
        field: labels.name,
        message: !name
          ? `${labels.name} is required.`
          : `${labels.name} must be at most 150 characters.`,
      });
    }

    const capNumber = normalizeCapNumber(values.capNumber);
    if (!capNumber) {
      rowErrors.push({
        field: labels.capNumber,
        message: `${labels.capNumber} is required.`,
      });
    } else if (!isValidCapNumber(capNumber)) {
      rowErrors.push({
        field: labels.capNumber,
        message: `${labels.capNumber} must be 6 to 20 letters or digits.`,
      });
    } else if (seenCaps.has(capNumber)) {
      rowErrors.push({
        field: labels.capNumber,
        message: `Duplicate ${labels.capNumber} inside file (first seen at row ${seenCaps.get(capNumber)}).`,
      });
    } else {
      seenCaps.set(capNumber, rowNumber);
    }

    const courseRaw = normalizeSpace(values.course);
    if (!isMeritLayout && (!courseRaw || courseRaw.length > 150)) {
      rowErrors.push({
        field: "Course",
        message: !courseRaw ? "Course is required." : "Course must be at most 150 characters.",
      });
    } else if (isMeritLayout && courseRaw.length > 150) {
      rowErrors.push({
        field: "Course",
        message: "Course must be at most 150 characters.",
      });
    }
    const course = courseRaw || undefined;

    const branchRaw = normalizeSpace(values.branch);
    const departmentId = branchRaw ? resolveDepartmentId(deptMap, branchRaw) : undefined;
    if (!branchRaw) {
      rowErrors.push({ field: labels.branch, message: `${labels.branch} is required.` });
    } else if (!departmentId) {
      rowErrors.push({
        field: labels.branch,
        message: `Unknown ${labels.branch.toLowerCase()} "${branchRaw}".`,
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

    // Optional merit-list fields: undefined when column missing or cell empty so updates preserve existing DB values.
    const admissionCategoryRaw = normalizeSpace(values.admissionCategory);
    if (admissionCategoryRaw.length > 50) {
      rowErrors.push({
        field: "SeatType",
        message: "SeatType must be at most 50 characters.",
      });
    }
    const admissionCategory = admissionCategoryRaw || undefined;

    const meritNoRaw = normalizeSpace(values.meritNo);
    let meritNo;
    if (meritNoRaw) {
      const parsedMeritNo = Number(meritNoRaw);
      if (!/^\d+$/.test(meritNoRaw) || !Number.isSafeInteger(parsedMeritNo) || parsedMeritNo <= 0 || parsedMeritNo > 10000000) {
        rowErrors.push({
          field: "MeritNo",
          message: "MeritNo must be a positive whole number.",
        });
      } else {
        meritNo = parsedMeritNo;
      }
    }

    const meritPercentRaw = normalizeSpace(values.meritPercent);
    let meritPercent;
    if (meritPercentRaw) {
      const parsedPct = Number(meritPercentRaw);
      if (!Number.isFinite(parsedPct) || parsedPct < 0 || parsedPct > 100) {
        rowErrors.push({
          field: "Merit %",
          message: "Merit % must be a number between 0 and 100.",
        });
      } else {
        meritPercent = Number(parsedPct.toFixed(2));
      }
    }

    const genderRaw = normalizeSpace(values.gender);
    if (genderRaw.length > 30) {
      rowErrors.push({
        field: "Gender",
        message: "Gender must be at most 30 characters.",
      });
    }
    const gender = genderRaw || undefined;

    const technicalRaw = normalizeSpace(values.technical);
    if (technicalRaw.length > 20) {
      rowErrors.push({
        field: "Technical",
        message: "Technical must be at most 20 characters.",
      });
    }
    const technical = technicalRaw || undefined;

    const deptCodeRaw = normalizeSpace(values.deptCode);
    if (deptCodeRaw.length > 40) {
      rowErrors.push({
        field: "Dept Code",
        message: "Dept Code must be at most 40 characters.",
      });
    }
    const deptCode = deptCodeRaw || undefined;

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
      admissionCategory,
      meritNo,
      meritPercent,
      gender,
      technical,
      deptCode,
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
