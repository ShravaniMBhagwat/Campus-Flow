import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";

if (!process.env.DATABASE_URL) {
  console.error("Error: DATABASE_URL is required in backend/.env");
  process.exit(1);
}

const seedPassword = process.env.SEED_PASSWORD;
if (!seedPassword || seedPassword === "replace-with-local-seed-password") {
  console.error(
    "Error: Set a real local SEED_PASSWORD in backend/.env before running the seed.",
  );
  process.exit(1);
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
];

const NCL_CATEGORIES = ["VJ/DT", "NT-A", "NT-B", "NT-C", "NT-D", "OBC", "SBC"];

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

const ROUNDS = ["Dummy Round 1", "Dummy Round 2", "Dummy Round 3"];

async function main() {
  const passwordHash = await bcrypt.hash(seedPassword, 10);

  // 1. Departments
  const departments = [];
  for (const dept of DEPARTMENTS) {
    const saved = await prisma.department.upsert({
      where: { code: dept.code },
      update: {
        name: dept.name,
        coordinatorPhone: "To be confirmed",
      },
      create: {
        name: dept.name,
        code: dept.code,
        coordinatorPhone: "To be confirmed",
      },
    });
    departments.push(saved);
  }

  // 2. Stages
  const stages = [];
  for (const stage of STAGES) {
    const saved = await prisma.stage.upsert({
      where: { order: stage.order },
      update: {
        name: stage.name,
        defaultLocation: stage.defaultLocation,
        instructions: stage.instructions,
        isDepartmentSpecific: stage.isDepartmentSpecific,
        requiresReference: stage.requiresReference,
        referenceLabel: stage.referenceLabel,
      },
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
        update: { text: "To be confirmed" },
        create: {
          stageId: stage.id,
          departmentId: dept.id,
          text: "To be confirmed",
        },
      });
    }
  }

  // 4. Global fallback Setting
  await prisma.setting.upsert({
    where: { key: "coordinatorPhone" },
    update: { value: "To be confirmed" },
    create: { key: "coordinatorPhone", value: "To be confirmed" },
  });

  // 5. Users: 1 ADMIN + 10 STAFF (one per stage)
  await prisma.user.upsert({
    where: { email: "admin@example.com" },
    update: {
      name: "Dummy Admin",
      passwordHash,
      role: "ADMIN",
      departmentId: null,
      isActive: true,
    },
    create: {
      name: "Dummy Admin",
      email: "admin@example.com",
      passwordHash,
      role: "ADMIN",
      departmentId: null,
      isActive: true,
    },
  });

  for (const stage of stages) {
    const staffUser = await prisma.user.upsert({
      where: { email: `staff${stage.order}@example.com` },
      update: {
        name: `Dummy Staff Stage ${stage.order}`,
        passwordHash,
        role: "STAFF",
        departmentId: null,
        isActive: true,
      },
      create: {
        name: `Dummy Staff Stage ${stage.order}`,
        email: `staff${stage.order}@example.com`,
        passwordHash,
        role: "STAFF",
        departmentId: null,
        isActive: true,
      },
    });

    await prisma.staffStage.upsert({
      where: {
        userId_stageId: {
          userId: staffUser.id,
          stageId: stage.id,
        },
      },
      update: {},
      create: {
        userId: staffUser.id,
        stageId: stage.id,
      },
    });
  }

  // 6. Admission categories (real set, Open first)
  const categoryByName = new Map();
  for (const name of CATEGORIES) {
    const saved = await prisma.admissionCategory.upsert({
      where: { name },
      update: {},
      create: { name },
    });
    categoryByName.set(name, saved);
  }

  // 7. 1,200 dummy students (120 per department) with deterministic category blocks
  const categoryBlock200 = buildCategoryBlock200();
  const capNumbersByCategory = new Map(CATEGORIES.map((name) => [name, []]));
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
      const admissionRound = ROUNDS[(counter - 1) % ROUNDS.length];

      capNumbersByCategory.get(categoryName).push(capNumber);
      students.push({
        capNumber,
        name: `${firstName} ${lastName} ${counter}`,
        course: "B.Tech",
        departmentId: dept.id,
        categoryId: category.id,
        admissionRound,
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

  // Reassign existing TEST students deterministically (createMany skips existing rows)
  for (const [categoryName, capNumbers] of capNumbersByCategory.entries()) {
    if (capNumbers.length === 0) continue;
    await prisma.admittedStudent.updateMany({
      where: { capNumber: { in: capNumbers } },
      data: { categoryId: categoryByName.get(categoryName).id },
    });
  }

  // Reassign any remaining non-TEST students pointing to old Dummy Category rows,
  // sync all existing Journey rows to their student's category, then delete Dummy Categories.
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
  }

  await prisma.$executeRaw`
    UPDATE "Journey" AS j
    SET "categoryId" = s."categoryId"
    FROM "AdmittedStudent" AS s
    WHERE j."admittedStudentId" = s."id"
      AND j."categoryId" IS DISTINCT FROM s."categoryId"
  `;

  if (dummyCategories.length > 0) {
    await prisma.admissionCategory.deleteMany({
      where: { id: { in: dummyCategories.map((c) => c.id) } },
    });
  }

  // 8. Document items and category-wise checklist mappings
  const docByKey = new Map();
  for (const item of DOCUMENT_ITEMS) {
    const saved = await prisma.documentItem.upsert({
      where: {
        name_kind: {
          name: item.name,
          kind: item.kind,
        },
      },
      update: {
        appliesToAll: item.appliesToAll,
        isConditional: item.isConditional,
        note: item.note,
        sortOrder: item.sortOrder,
        isActive: true,
      },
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

  // Reset category-document links for seeded categories so re-running seed keeps an exact mirror
  await prisma.categoryDocument.deleteMany({
    where: {
      categoryId: { in: CATEGORIES.map((name) => categoryByName.get(name).id) },
    },
  });

  await prisma.categoryDocument.createMany({
    data: CATEGORY_DOCUMENT_LINKS.map((link) => ({
      categoryId: categoryByName.get(link.categoryName).id,
      documentId: docByKey.get(`${link.kind}:${link.documentName}`).id,
      isConditionalOverride: link.isConditionalOverride ?? null,
      noteOverride: link.noteOverride ?? null,
    })),
    skipDuplicates: true,
  });

  console.log("Seed completed successfully.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
