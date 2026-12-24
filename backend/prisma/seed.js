import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";
import { buildDummyStudentFields } from "./dummyStudentFields.js";

const args = new Set(process.argv.slice(2));
const isProdSeed =
  process.env.NODE_ENV === "production" || args.has("--prod");
const resetChecklists = args.has("--reset-checklists");
const seedDummyStudents =
  args.has("--with-dummy-students") ||
  (process.env.SEED_DUMMY_STUDENTS !== undefined
    ? process.env.SEED_DUMMY_STUDENTS === "true"
    : !isProdSeed);

if (isProdSeed && resetChecklists) {
  console.error("Error: --reset-checklists is refused in production.");
  process.exit(1);
}

if (!process.env.DATABASE_URL) {
  console.error("Error: DATABASE_URL is required in backend/.env");
  process.exit(1);
}

const WEAK_SEED_PASSWORDS = new Set([
  "replace-with-local-seed-password",
  "replace-with-strong-admin-password",
  "replace-with-strong-staff-password",
  "password123",
  "password1234",
  "123456789",
  "123456789012",
  "admin123456",
  "changeme123",
]);

function validateSeedPassword(value, envName, { strict }) {
  if (!value || value === "replace-with-local-seed-password") {
    console.error(`Error: Set a real ${envName} before running the seed.`);
    process.exit(1);
  }
  if (Buffer.byteLength(value, "utf8") > 72) {
    console.error(`Error: ${envName} must not exceed 72 bytes.`);
    process.exit(1);
  }
  if (strict) {
    if (WEAK_SEED_PASSWORDS.has(value.toLowerCase())) {
      console.error(`Error: ${envName} is too weak for production.`);
      process.exit(1);
    }
    const hasLower = /[a-z]/.test(value);
    const hasUpper = /[A-Z]/.test(value);
    const hasDigit = /\d/.test(value);
    if (value.length < 12 || !hasLower || !hasUpper || !hasDigit || new Set(value).size < 6) {
      console.error(
        `Error: ${envName} in production must be at least 12 characters and include uppercase, lowercase, and a digit.`,
      );
      process.exit(1);
    }
  }
  return value;
}

const adminEmail = String(process.env.SEED_ADMIN_EMAIL || "admin@example.com")
  .trim()
  .toLowerCase();

let adminPassword;
let staffPassword;
if (isProdSeed) {
  adminPassword = validateSeedPassword(
    process.env.SEED_ADMIN_PASSWORD,
    "SEED_ADMIN_PASSWORD",
    { strict: true },
  );
  staffPassword = validateSeedPassword(
    process.env.SEED_STAFF_PASSWORD,
    "SEED_STAFF_PASSWORD",
    { strict: true },
  );
  if (adminPassword === staffPassword) {
    console.error("Error: SEED_ADMIN_PASSWORD and SEED_STAFF_PASSWORD must be different in production.");
    process.exit(1);
  }
} else {
  const devSeed = validateSeedPassword(process.env.SEED_PASSWORD, "SEED_PASSWORD", {
    strict: false,
  });
  adminPassword = process.env.SEED_ADMIN_PASSWORD || devSeed;
  staffPassword = process.env.SEED_STAFF_PASSWORD || devSeed;
}

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({ adapter });

const DEPARTMENTS = [
  { name: "Computer Engineering", code: "COMP" },
  { name: "Information Technology", code: "IT" },
  { name: "Artificial Intelligence and Data Science", code: "AIDS" },
  { name: "Computer Science and Design", code: "CSD" },
  { name: "Electronics and Telecommunication Engineering", code: "EXTC" },
  { name: "Electrical Engineering", code: "ELEC" },
  { name: "Mechanical Engineering", code: "MECH" },
  { name: "Civil Engineering", code: "CIVIL" },
  { name: "Chemical Engineering", code: "CHEM" },
  { name: "Robotics and Automation", code: "ROBO" },
];

const STAGES = [
  {
    order: 1,
    name: "Reception",
    defaultLocation: "Ground Floor",
    instructions: "Buy and pay for the admission form at the counter, then fill it in.",
    isDepartmentSpecific: false,
    requiresReference: false,
    referenceLabel: null,
  },
  {
    order: 2,
    name: "Seat Acceptance & Form Submission",
    defaultLocation: "To be confirmed",
    instructions: "Submit the filled admission form and complete seat acceptance and verification.",
    isDepartmentSpecific: false,
    requiresReference: false,
    referenceLabel: null,
  },
  {
    order: 3,
    name: "Original Documents Verification & Submission",
    defaultLocation: null,
    instructions: "To be confirmed",
    isDepartmentSpecific: true,
    requiresReference: false,
    referenceLabel: null,
  },
  {
    order: 4,
    name: "Scholarship Verification",
    defaultLocation: "Third Floor",
    instructions: "To be confirmed",
    isDepartmentSpecific: false,
    requiresReference: false,
    referenceLabel: null,
  },
  {
    order: 5,
    name: "ERP Registration",
    defaultLocation: null,
    instructions: "To be confirmed",
    isDepartmentSpecific: true,
    requiresReference: false,
    referenceLabel: null,
  },
  {
    order: 6,
    name: "Photo, Signature & Thumb Verification",
    defaultLocation: "Admission Centre, Third Floor",
    instructions: "To be confirmed",
    isDepartmentSpecific: false,
    requiresReference: false,
    referenceLabel: null,
  },
  {
    order: 7,
    name: "Fees Payment",
    defaultLocation: "Admission Centre, Third Floor",
    instructions: "To be confirmed",
    isDepartmentSpecific: false,
    requiresReference: false,
    referenceLabel: null,
  },
  {
    order: 8,
    name: "DTE Confirmation",
    defaultLocation: "Admission Centre, Third Floor",
    instructions: "To be confirmed",
    isDepartmentSpecific: false,
    requiresReference: true,
    referenceLabel: "Confirmation letter receipt number",
  },
  {
    order: 9,
    name: "Academic Bank of Credits",
    defaultLocation: "Admission Centre, Third Floor",
    instructions: "To be confirmed",
    isDepartmentSpecific: false,
    requiresReference: false,
    referenceLabel: null,
  },
  {
    order: 10,
    name: "Institute ID Card",
    defaultLocation: "Admission Centre, Third Floor",
    instructions: "To be confirmed",
    isDepartmentSpecific: false,
    requiresReference: false,
    referenceLabel: null,
  },
];

// Sample categories and checklists below come from public sources
// (KKWIEER admission page and college MahaDBT notices); the college must
// confirm; admins can edit.
const CATEGORIES = [
  "Open",
  "SC",
  "ST",
  "VJ/DT",
  "NT-A",
  "NT-B",
  "NT-C",
  "NT-D",
  "OBC",
  "SBC",
  "EWS",
  "SEBC",
];

// A.Y. 2025-26 fee schedule (tuition / development / other + mandatory 237 insurance).
const FEE_CATEGORIES = [
  { code: "OPEN_MANG_QUOTA", name: "OPEN / MANG. Quota", academicYear: "A.Y. 2025-26", tuitionFee: 141739, developmentFee: 21261, otherFee: 0, insuranceFee: 237, note: null, sortOrder: 1 },
  { code: "OBC", name: "OBC", academicYear: "A.Y. 2025-26", tuitionFee: 70870, developmentFee: 21261, otherFee: 0, insuranceFee: 237, note: null, sortOrder: 2 },
  { code: "EBC", name: "EBC", academicYear: "A.Y. 2025-26", tuitionFee: 70870, developmentFee: 21261, otherFee: 0, insuranceFee: 237, note: null, sortOrder: 3 },
  { code: "EWS", name: "EWS", academicYear: "A.Y. 2025-26", tuitionFee: 70870, developmentFee: 21261, otherFee: 0, insuranceFee: 237, note: null, sortOrder: 4 },
  { code: "SEBC", name: "SEBC", academicYear: "A.Y. 2025-26", tuitionFee: 70870, developmentFee: 21261, otherFee: 0, insuranceFee: 237, note: null, sortOrder: 5 },
  { code: "OBC_GIRLS", name: "OBC (For Girls)", academicYear: "A.Y. 2025-26", tuitionFee: 0, developmentFee: 21261, otherFee: 0, insuranceFee: 237, note: "eligible students only, as per Government GR", sortOrder: 6 },
  { code: "EBC_GIRLS", name: "EBC (For Girls)", academicYear: "A.Y. 2025-26", tuitionFee: 0, developmentFee: 21261, otherFee: 0, insuranceFee: 237, note: "eligible students only, as per Government GR", sortOrder: 7 },
  { code: "EWS_GIRLS", name: "EWS (For Girls)", academicYear: "A.Y. 2025-26", tuitionFee: 0, developmentFee: 21261, otherFee: 0, insuranceFee: 237, note: "eligible students only, as per Government GR", sortOrder: 8 },
  { code: "SEBC_GIRLS", name: "SEBC (For Girls)", academicYear: "A.Y. 2025-26", tuitionFee: 0, developmentFee: 21261, otherFee: 0, insuranceFee: 237, note: "eligible students only, as per Government GR", sortOrder: 9 },
  { code: "TFWS", name: "TFWS", academicYear: "A.Y. 2025-26", tuitionFee: 0, developmentFee: 21261, otherFee: 0, insuranceFee: 237, note: null, sortOrder: 10 },
  { code: "VJNT", name: "VJNT", academicYear: "A.Y. 2025-26", tuitionFee: 0, developmentFee: 21261, otherFee: 0, insuranceFee: 237, note: null, sortOrder: 11 },
  { code: "SBC", name: "SBC", academicYear: "A.Y. 2025-26", tuitionFee: 0, developmentFee: 21261, otherFee: 0, insuranceFee: 237, note: null, sortOrder: 12 },
  { code: "SC", name: "SC", academicYear: "A.Y. 2025-26", tuitionFee: 0, developmentFee: 0, otherFee: 0, insuranceFee: 237, note: null, sortOrder: 13 },
  { code: "ST", name: "ST", academicYear: "A.Y. 2025-26", tuitionFee: 0, developmentFee: 0, otherFee: 0, insuranceFee: 237, note: null, sortOrder: 14 },
  { code: "JK_QUOTA", name: "J&K Quota", academicYear: "A.Y. 2025-26", tuitionFee: 15000, developmentFee: 5000, otherFee: 4000, insuranceFee: 237, note: null, sortOrder: 15 },
];

// Exact counts per 200-student block (1,200 students = 6 identical blocks):
// Open 80, OBC 40, EWS 14, SC 20, ST 10, VJ/DT 10, NT-A..D 5 each, SBC 6.
const CATEGORY_BLOCK_COUNTS = [
  { name: "Open", count: 80 },
  { name: "OBC", count: 40 },
  { name: "SC", count: 20 },
  { name: "EWS", count: 14 },
  { name: "ST", count: 10 },
  { name: "VJ/DT", count: 10 },
  { name: "SBC", count: 6 },
  { name: "NT-A", count: 5 },
  { name: "NT-B", count: 5 },
  { name: "NT-C", count: 5 },
  { name: "NT-D", count: 5 },
];

function buildCategoryBlock200() {
  const total = 200;
  const accum = CATEGORY_BLOCK_COUNTS.map(() => 0);
  const remaining = CATEGORY_BLOCK_COUNTS.map((c) => c.count);
  const block = [];

  for (let step = 0; step < total; step++) {
    let bestIdx = -1;
    let bestScore = -Infinity;

    for (let i = 0; i < CATEGORY_BLOCK_COUNTS.length; i++) {
      if (remaining[i] <= 0) continue;
      accum[i] += CATEGORY_BLOCK_COUNTS[i].count;
      if (accum[i] > bestScore) {
        bestScore = accum[i];
        bestIdx = i;
      }
    }

    accum[bestIdx] -= total;
    remaining[bestIdx] -= 1;
    block.push(CATEGORY_BLOCK_COUNTS[bestIdx].name);
  }

  return block;
}

const RESERVED_CASTE_CATEGORIES = [
  "SC",
  "ST",
  "VJ/DT",
  "NT-A",
  "NT-B",
  "NT-C",
  "NT-D",
  "OBC",
  "SBC",
  "SEBC",
];

const NCL_CATEGORIES = ["VJ/DT", "NT-A", "NT-B", "NT-C", "NT-D", "OBC", "SBC", "SEBC"];

const DOCUMENT_ITEMS = [
  // Admission checklist - applies to all categories
  { name: "MHT-CET / JEE Main scorecard", kind: "ADMISSION", appliesToAll: true, isConditional: false, note: null, sortOrder: 1 },
  { name: "Allotment letter", kind: "ADMISSION", appliesToAll: true, isConditional: false, note: null, sortOrder: 2 },
  { name: "SSC (Std X) marks statement", kind: "ADMISSION", appliesToAll: true, isConditional: false, note: null, sortOrder: 3 },
  { name: "HSC (Std XII) marks statement", kind: "ADMISSION", appliesToAll: true, isConditional: false, note: null, sortOrder: 4 },
  { name: "School/College leaving certificate after HSC", kind: "ADMISSION", appliesToAll: true, isConditional: false, note: null, sortOrder: 5 },
  { name: "Certificate of Indian nationality", kind: "ADMISSION", appliesToAll: true, isConditional: false, note: null, sortOrder: 6 },
  { name: "Domicile certificate", kind: "ADMISSION", appliesToAll: true, isConditional: false, note: null, sortOrder: 7 },
  { name: "Aadhaar card", kind: "ADMISSION", appliesToAll: true, isConditional: false, note: null, sortOrder: 8 },
  { name: "Passport-size photographs (3)", kind: "ADMISSION", appliesToAll: true, isConditional: false, note: null, sortOrder: 9 },
  { name: "Migration certificate", kind: "ADMISSION", appliesToAll: true, isConditional: true, note: null, sortOrder: 10 },
  { name: "Transference certificate", kind: "ADMISSION", appliesToAll: true, isConditional: true, note: null, sortOrder: 11 },
  { name: "Education gap affidavit on Rs. 100 stamp paper", kind: "ADMISSION", appliesToAll: true, isConditional: true, note: null, sortOrder: 12 },

  // Admission checklist - category-specific
  { name: "Caste certificate", kind: "ADMISSION", appliesToAll: false, isConditional: false, note: null, sortOrder: 13 },
  { name: "Caste validity certificate", kind: "ADMISSION", appliesToAll: false, isConditional: false, note: null, sortOrder: 14 },
  { name: "Non-creamy layer certificate", kind: "ADMISSION", appliesToAll: false, isConditional: false, note: "valid up to 31 March 2027", sortOrder: 15 },

  // Scholarship checklist (eligibility stage only)
  { name: "Income certificate (from Tahsildar)", kind: "SCHOLARSHIP", appliesToAll: false, isConditional: false, note: null, sortOrder: 1 },
  {
    name: "Income certificate",
    kind: "SCHOLARSHIP",
    appliesToAll: false,
    isConditional: false,
    note: "father; if the father has expired, the mother's with supporting documents",
    sortOrder: 2,
  },
  {
    name: "Income certificate of father",
    kind: "SCHOLARSHIP",
    appliesToAll: false,
    isConditional: true,
    note: "for the EBC benefit",
    sortOrder: 3,
  },
  { name: "Domicile certificate", kind: "SCHOLARSHIP", appliesToAll: false, isConditional: false, note: null, sortOrder: 4 },
  { name: "Caste certificate", kind: "SCHOLARSHIP", appliesToAll: false, isConditional: false, note: null, sortOrder: 5 },
  { name: "Caste validity certificate", kind: "SCHOLARSHIP", appliesToAll: false, isConditional: false, note: null, sortOrder: 6 },
  { name: "Non-creamy layer certificate", kind: "SCHOLARSHIP", appliesToAll: false, isConditional: false, note: null, sortOrder: 7 },
  {
    name: "Affidavit for students availing the MahaDBT scholarship",
    kind: "SCHOLARSHIP",
    appliesToAll: false,
    isConditional: false,
    note: null,
    sortOrder: 8,
  },
];

const CATEGORY_DOCUMENT_LINKS = [
  // Admission category-specific
  ...RESERVED_CASTE_CATEGORIES.map((categoryName) => ({
    categoryName,
    kind: "ADMISSION",
    documentName: "Caste certificate",
  })),
  ...RESERVED_CASTE_CATEGORIES.map((categoryName) => ({
    categoryName,
    kind: "ADMISSION",
    documentName: "Caste validity certificate",
  })),
  ...NCL_CATEGORIES.map((categoryName) => ({
    categoryName,
    kind: "ADMISSION",
    documentName: "Non-creamy layer certificate",
  })),

  // Scholarship: SC, ST
  ...["SC", "ST"].flatMap((categoryName) => [
    { categoryName, kind: "SCHOLARSHIP", documentName: "Income certificate (from Tahsildar)" },
    { categoryName, kind: "SCHOLARSHIP", documentName: "Domicile certificate" },
    { categoryName, kind: "SCHOLARSHIP", documentName: "Caste certificate" },
    {
      categoryName,
      kind: "SCHOLARSHIP",
      documentName: "Caste validity certificate",
      isConditionalOverride: true,
      noteOverride: "where required",
    },
  ]),

  // Scholarship: VJ/DT, NT-A..D, OBC, SBC
  ...NCL_CATEGORIES.flatMap((categoryName) => [
    { categoryName, kind: "SCHOLARSHIP", documentName: "Income certificate" },
    { categoryName, kind: "SCHOLARSHIP", documentName: "Domicile certificate" },
    { categoryName, kind: "SCHOLARSHIP", documentName: "Caste certificate" },
    { categoryName, kind: "SCHOLARSHIP", documentName: "Caste validity certificate" },
    { categoryName, kind: "SCHOLARSHIP", documentName: "Non-creamy layer certificate" },
    {
      categoryName,
      kind: "SCHOLARSHIP",
      documentName: "Affidavit for students availing the MahaDBT scholarship",
    },
  ]),

  // Scholarship: Open, EWS
  ...["Open", "EWS"].flatMap((categoryName) => [
    { categoryName, kind: "SCHOLARSHIP", documentName: "Income certificate of father" },
    {
      categoryName,
      kind: "SCHOLARSHIP",
      documentName: "Domicile certificate",
      isConditionalOverride: true,
    },
    {
      categoryName,
      kind: "SCHOLARSHIP",
      documentName: "Affidavit for students availing the MahaDBT scholarship",
      isConditionalOverride: true,
    },
  ]),
];

const FIRST_NAMES = [
  "Aarav",
  "Vivaan",
  "Aditya",
  "Vihaan",
  "Arjun",
  "Sai",
  "Reyansh",
  "Ayaan",
  "Krishna",
  "Ishaan",
  "Ananya",
  "Diya",
  "Saanvi",
  "Aadhya",
  "Kiara",
  "Pari",
  "Myra",
  "Ira",
  "Riya",
  "Kavya",
];

const LAST_NAMES = [
  "Sharma",
  "Patel",
  "Kulkarni",
  "Deshmukh",
  "Joshi",
  "Verma",
  "Singh",
  "Nair",
  "Reddy",
  "Gupta",
  "Mehta",
  "Iyer",
];

async function main() {
  const adminPasswordHash = await bcrypt.hash(adminPassword, 10);
  const staffPasswordHash = await bcrypt.hash(staffPassword, 10);

  // 1. Departments (update: {} preserves admin-edited names and coordinator phones)
  const departments = [];
  for (const dept of DEPARTMENTS) {
    const saved = await prisma.department.upsert({
      where: { code: dept.code },
      update: {},
      create: {
        name: dept.name,
        code: dept.code,
        coordinatorPhone: "To be confirmed",
      },
    });
    departments.push(saved);
  }

  // 2. Stages (update: {} preserves admin-edited names, locations, instructions, and reference rules)
  const stages = [];
  for (const stage of STAGES) {
    const saved = await prisma.stage.upsert({
      where: { order: stage.order },
      update: {},
      create: stage,
    });
    stages.push(saved);
  }

  // 3. StageLocations for department-specific stages (3 and 5)
  const deptSpecificStages = stages.filter((s) => s.isDepartmentSpecific);
  for (const stage of deptSpecificStages) {
    for (const dept of departments) {
      await prisma.stageLocation.upsert({
        where: {
          stageId_departmentId: {
            stageId: stage.id,
            departmentId: dept.id,
          },
        },
        update: {},
        create: {
          stageId: stage.id,
          departmentId: dept.id,
          text: "To be confirmed",
        },
      });
    }
  }

  // 4. Global fallback Setting (never overwrite admin-edited value)
  await prisma.setting.upsert({
    where: { key: "coordinatorPhone" },
    update: {},
    create: { key: "coordinatorPhone", value: "To be confirmed" },
  });

  // 5. Users: 1 ADMIN + 10 STAFF (create-only; never reset passwords/active flags/stages on re-run)
  const existingAdmin = await prisma.user.findUnique({
    where: { email: adminEmail },
    select: { id: true },
  });
  if (!existingAdmin) {
    await prisma.user.create({
      data: {
        name: isProdSeed ? "Admission Admin" : "Dummy Admin",
        email: adminEmail,
        passwordHash: adminPasswordHash,
        role: "ADMIN",
        departmentId: null,
        isActive: true,
      },
    });
  }

  for (const stage of stages) {
    const staffEmail = `staff${stage.order}@example.com`;
    const existingStaff = await prisma.user.findUnique({
      where: { email: staffEmail },
      select: { id: true },
    });
    if (!existingStaff) {
      const createdStaff = await prisma.user.create({
        data: {
          name: isProdSeed ? `Stage ${stage.order} Staff` : `Dummy Staff Stage ${stage.order}`,
          email: staffEmail,
          passwordHash: staffPasswordHash,
          role: "STAFF",
          departmentId: null,
          isActive: true,
        },
      });
      await prisma.staffStage.upsert({
        where: {
          userId_stageId: {
            userId: createdStaff.id,
            stageId: stage.id,
          },
        },
        update: {},
        create: {
          userId: createdStaff.id,
          stageId: stage.id,
        },
      });
    }
  }

  // 6. Admission categories (never overwrite admin-edited isActive flags)
  const categoryByName = new Map();
  const newlyCreatedCategoryNames = new Set();
  for (const name of CATEGORIES) {
    const existingCat = await prisma.admissionCategory.findUnique({
      where: { name },
    });
    if (existingCat) {
      categoryByName.set(name, existingCat);
    } else {
      const createdCat = await prisma.admissionCategory.create({ data: { name } });
      categoryByName.set(name, createdCat);
      newlyCreatedCategoryNames.add(name);
    }
  }

  // 7. Dummy students (only in dev/test or when explicitly requested via flag/env)
  if (seedDummyStudents) {
    const categoryBlock200 = buildCategoryBlock200();
    const existingMerits = await prisma.admittedStudent.findMany({
      where: { meritNo: { not: null } },
      select: { meritNo: true },
    });
    const usedMeritNos = new Set(existingMerits.map((row) => row.meritNo));
    const students = [];
    let counter = 1;
    for (const dept of departments) {
      for (let i = 0; i < 120; i++) {
        const capNumber = `TEST${String(counter).padStart(6, "0")}`;
        const firstName = FIRST_NAMES[(counter - 1) % FIRST_NAMES.length];
        const lastName =
          LAST_NAMES[Math.floor((counter - 1) / FIRST_NAMES.length) % LAST_NAMES.length];
        const categoryName = categoryBlock200[(counter - 1) % 200];
        const category = categoryByName.get(categoryName);
        const dummyFields = buildDummyStudentFields({
          counter,
          categoryName,
          department: dept,
          usedMeritNos,
        });

        students.push({
          capNumber,
          name: `${firstName} ${lastName} ${counter}`,
          course: "B.Tech",
          departmentId: dept.id,
          categoryId: category.id,
          admissionRound: dummyFields.admissionRound,
          admissionCategory: dummyFields.admissionCategory,
          meritNo: dummyFields.meritNo,
          meritPercent: dummyFields.meritPercent,
          gender: dummyFields.gender,
          technical: dummyFields.technical,
          deptCode: dummyFields.deptCode,
          mobile: `900000${String(counter).padStart(4, "0")}`,
          email: `student${String(counter).padStart(4, "0")}@example.com`,
        });
        counter += 1;
      }
    }

    await prisma.admittedStudent.createMany({
      data: students,
      skipDuplicates: true,
    });
  }

  // Clean up legacy Dummy Category rows only if present
  const dummyCategories = await prisma.admissionCategory.findMany({
    where: { name: { startsWith: "Dummy Category" } },
    select: { id: true },
  });

  if (dummyCategories.length > 0) {
    const dummyIds = dummyCategories.map((c) => c.id);
    await prisma.admittedStudent.updateMany({
      where: { categoryId: { in: dummyIds } },
      data: { categoryId: categoryByName.get("Open").id },
    });

    await prisma.$executeRaw`
      UPDATE "Journey" AS j
      SET "categoryId" = s."categoryId"
      FROM "AdmittedStudent" AS s
      WHERE j."admittedStudentId" = s."id"
        AND j."categoryId" IS DISTINCT FROM s."categoryId"
    `;

    await prisma.admissionCategory.deleteMany({
      where: { id: { in: dummyIds } },
    });
  }

  // 8. Document items and category-wise checklist mappings (preserve admin edits & removals)
  const docByKey = new Map();
  for (const item of DOCUMENT_ITEMS) {
    const saved = await prisma.documentItem.upsert({
      where: {
        name_kind: {
          name: item.name,
          kind: item.kind,
        },
      },
      update: {},
      create: {
        name: item.name,
        kind: item.kind,
        appliesToAll: item.appliesToAll,
        isConditional: item.isConditional,
        note: item.note,
        sortOrder: item.sortOrder,
        isActive: true,
      },
    });
    docByKey.set(`${item.kind}:${item.name}`, saved);
  }

  const existingLinkCount = await prisma.categoryDocument.count();
  if (resetChecklists) {
    await prisma.categoryDocument.deleteMany({
      where: {
        categoryId: { in: CATEGORIES.map((name) => categoryByName.get(name).id) },
      },
    });
  }

  // Only populate default links on an empty checklist table, for newly created categories,
  // or when --reset-checklists is explicitly passed in non-production.
  const categoriesToLink =
    resetChecklists || existingLinkCount === 0
      ? new Set(CATEGORIES)
      : newlyCreatedCategoryNames;

  const linksToCreate = CATEGORY_DOCUMENT_LINKS.filter((link) =>
    categoriesToLink.has(link.categoryName),
  ).map((link) => ({
    categoryId: categoryByName.get(link.categoryName).id,
    documentId: docByKey.get(`${link.kind}:${link.documentName}`).id,
    isConditionalOverride: link.isConditionalOverride ?? null,
    noteOverride: link.noteOverride ?? null,
  }));

  if (linksToCreate.length > 0) {
    await prisma.categoryDocument.createMany({
      data: linksToCreate,
      skipDuplicates: true,
    });
  }

  // 9. Fee categories (A.Y. 2025-26) in both dev and production (never overwrite existing rows)
  for (const fee of FEE_CATEGORIES) {
    await prisma.feeCategory.upsert({
      where: { code: fee.code },
      update: {},
      create: fee,
    });
  }

  console.log(
    `Seed completed (${isProdSeed ? "production" : "development"}, dummyStudents=${seedDummyStudents}).`,
  );
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
