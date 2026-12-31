import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(__dirname, "..");

function loadDotEnv() {
  const envPath = path.join(backendDir, ".env");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    let val = line.slice(eqIndex + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadDotEnv();

const { default: app } = await import("../src/app.js");
const { prisma } = await import("../src/lib/prisma.js");

const EXPECTED_BLOCK_200 = {
  Open: 80,
  OBC: 40,
  EWS: 14,
  SC: 20,
  ST: 10,
  "VJ/DT": 10,
  "NT-A": 5,
  "NT-B": 5,
  "NT-C": 5,
  "NT-D": 5,
  SBC: 6,
};

const EXPECTED_COMMON_ADMISSION = [
  "DTE Admission Confirmation Receipt (Green Print)",
  "FC Confirmation Receipt cum Acknowledgment",
  "DTE Allotment Letter",
  "Self-Verification & Seat Acceptance Letter",
  "SSC Marksheet",
  "HSC / ITI / MCVC Marksheet",
  "Caste Certificate",
  "Non-Creamy Layer Certificate",
  "EWS Eligibility Certificate",
  "Nationality & Domicile / Birth Certificate",
  "Domicile Certificate (Maharashtra)",
  "Gap Certificate (If Applicable)",
  "Income Certificate",
  "Defence Certificate",
  "Intermediate Drawing Certificate",
  "Disability Certificate (40% & Above)",
  "School Leaving Certificate",
  "Other",
];

const CONDITIONAL_ADMISSION_INDICES = new Set([6, 7, 8, 10, 11, 12, 13, 14, 15, 17]);

const BANNED_TEXT_PATTERNS = [
  "income limit",
  "fee amount",
  "bank passbook",
  "ration card",
  "fee receipt",
  "demand draft",
];

function findBannedKeysOrText(value, pathPrefix = "root") {
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const issue = findBannedKeysOrText(value[i], `${pathPrefix}[${i}]`);
      if (issue) return issue;
    }
    return null;
  }
  if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      if (
        k === "id" ||
        k === "categoryId" ||
        k === "documentId" ||
        k === "stageId" ||
        k === "passwordHash"
      ) {
        return `Unexpected internal key "${k}" at ${pathPrefix}`;
      }
      const issue = findBannedKeysOrText(v, `${pathPrefix}.${k}`);
      if (issue) return issue;
    }
    return null;
  }
  if (typeof value === "string") {
    const lower = value.toLowerCase();
    for (const banned of BANNED_TEXT_PATTERNS) {
      if (lower.includes(banned)) {
        return `Banned text "${banned}" found at ${pathPrefix}: ${value}`;
      }
    }
  }
  return null;
}

const results = [];
async function runTest(name, fn) {
  try {
    await fn();
    console.log(`PASS: ${name}`);
    results.push({ name, ok: true });
  } catch (err) {
    console.error(`FAIL: ${name} -> ${err.message}`);
    results.push({ name, ok: false });
  }
}

async function apiJson(baseUrl, route, options = {}) {
  const res = await fetch(`${baseUrl}${route}`, {
    method: options.method || "GET",
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

let server;
const createdStudentIds = [];

try {
  // Run seed twice upfront before creating test journeys
  await runTest("Double seed leaves exactly 12 real categories (including SEBC), 15 fee categories, and 0 dummy ones", async () => {
    execFileSync(process.execPath, ["prisma/seed.js"], {
      cwd: backendDir,
      stdio: "pipe",
    });
    execFileSync(process.execPath, ["prisma/seed.js"], {
      cwd: backendDir,
      stdio: "pipe",
    });

    const [categories, feeCategories] = await Promise.all([
      prisma.admissionCategory.findMany({
        orderBy: { id: "asc" },
        select: { id: true, name: true },
      }),
      prisma.feeCategory.findMany({
        orderBy: { sortOrder: "asc" },
        select: { id: true, code: true, name: true },
      }),
    ]);
    assert.equal(categories.length, 12, `Expected 12 categories, got ${categories.length}`);
    assert.ok(categories.some((c) => c.name === "SEBC"), "SEBC category must exist");
    assert.equal(feeCategories.length, 15, `Expected 15 fee categories, got ${feeCategories.length}`);
    const dummyLeft = categories.filter((c) => c.name.startsWith("Dummy Category"));
    assert.equal(dummyLeft.length, 0, "No Dummy Category rows may remain");
  });

  await runTest("All 1,200 TEST students have real categories with exact 200-block distribution", async () => {
    const students = await prisma.admittedStudent.findMany({
      where: { capNumber: { startsWith: "TEST" } },
      orderBy: { capNumber: "asc" },
      select: {
        capNumber: true,
        category: { select: { name: true } },
      },
    });
    assert.equal(students.length, 1200, `Expected 1200 TEST students, got ${students.length}`);

    const totals = {};
    for (let block = 0; block < 6; block++) {
      const slice = students.slice(block * 200, (block + 1) * 200);
      const blockCounts = {};
      for (const s of slice) {
        assert.ok(s.category?.name, `${s.capNumber} must have a real category`);
        assert.ok(!s.category.name.startsWith("Dummy"), `${s.capNumber} still has dummy category`);
        blockCounts[s.category.name] = (blockCounts[s.category.name] || 0) + 1;
        totals[s.category.name] = (totals[s.category.name] || 0) + 1;
      }
      for (const [catName, expected] of Object.entries(EXPECTED_BLOCK_200)) {
        assert.equal(
          blockCounts[catName] || 0,
          expected,
          `Block ${block + 1} count mismatch for ${catName}: expected ${expected}, got ${blockCounts[catName] || 0}`,
        );
      }
    }

    console.log("INFO: Verified 6 x 200 blocks. Total distribution across 1,200 students:", totals);
  });

  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const seedPassword = process.env.SEED_PASSWORD;
  assert.ok(seedPassword, "SEED_PASSWORD must be present in backend/.env");

  const stage1User = await prisma.user.findFirst({
    where: {
      role: "STAFF",
      isActive: true,
      staffStages: { some: { stage: { order: 1 } } },
    },
    select: { email: true },
  });
  assert.ok(stage1User, "Stage 1 staff user must exist");

  const loginRes = await apiJson(baseUrl, "/api/auth/login", {
    method: "POST",
    body: { email: stage1User.email, password: seedPassword },
  });
  assert.equal(loginRes.status, 200);
  const staffToken = loginRes.data.token;
  const stage1Id = loginRes.data.user.stageIds[0];

  await runTest("GET /api/staff/categories returns 12 real categories with Open first", async () => {
    const res = await apiJson(baseUrl, "/api/staff/categories", { token: staffToken });
    assert.equal(res.status, 200);
    assert.equal(res.data.categories.length, 12);
    assert.equal(res.data.categories[0].name, "Open");
    assert.ok(res.data.categories.some((c) => c.name === "SEBC"));
    assert.ok(
      res.data.categories.every((c) => !c.name.startsWith("Dummy")),
      "No dummy categories in staff list",
    );
  });

  // Pick one TEST student from block 6 (TEST001001..TEST001200) per category needed
  const categorySample = {};
  for (const catName of ["Open", "SC", "ST", "OBC"]) {
    const student = await prisma.admittedStudent.findFirst({
      where: {
        capNumber: { gte: "TEST001001", lte: "TEST001200" },
        category: { name: catName },
        journey: null,
      },
      orderBy: { capNumber: "desc" },
      select: { id: true, capNumber: true, mobile: true },
    });
    assert.ok(student, `Need an unused TEST student in category ${catName}`);
    categorySample[catName] = student;
  }

  async function enterStudent(student) {
    const last4 = student.mobile.replace(/\D/g, "").slice(-4);
    const enterRes = await apiJson(baseUrl, "/api/student/enter", {
      method: "POST",
      body: { capNumber: student.capNumber, mobileLast4: last4 },
    });
    assert.equal(enterRes.status, 200, "Student entry failed");
    createdStudentIds.push(student.id);
    return enterRes.data;
  }

  const openSession = await enterStudent(categorySample.Open);
  const scSession = await enterStudent(categorySample.SC);
  const stSession = await enterStudent(categorySample.ST);
  const obcSession = await enterStudent(categorySample.OBC);

  await runTest("Open student checklists (admission + scholarship) match seed with no IDs or banned terms", async () => {
    const stuRes = await apiJson(baseUrl, "/api/student/journey", {
      token: openSession.token,
    });
    assert.equal(stuRes.status, 200);
    assert.equal(stuRes.data.categoryName, "Open");
    assert.equal(stuRes.data.categoryConfirmed, false);

    const admNames = stuRes.data.documents.admission.map((d) => d.name);
    assert.deepEqual(admNames, EXPECTED_COMMON_ADMISSION);
    stuRes.data.documents.admission.forEach((doc, idx) => {
      assert.equal(
        doc.isConditional,
        CONDITIONAL_ADMISSION_INDICES.has(idx),
        `Unexpected isConditional at admission index ${idx} (${doc.name})`,
      );
    });

    assert.deepEqual(
      stuRes.data.documents.scholarship.map((d) => ({
        name: d.name,
        isConditional: d.isConditional,
        note: d.note,
      })),
      [
        {
          name: "Income certificate of father",
          isConditional: true,
          note: "for the EBC benefit",
        },
        { name: "Domicile certificate", isConditional: true, note: null },
        {
          name: "Affidavit for students availing the MahaDBT scholarship",
          isConditional: true,
          note: null,
        },
      ],
    );

    const issue = findBannedKeysOrText(stuRes.data);
    assert.equal(issue, null, issue);

    const staffRes = await apiJson(
      baseUrl,
      `/api/staff/journeys/${openSession.trackingId}`,
      { token: staffToken },
    );
    assert.equal(staffRes.status, 200);
    assert.equal(staffRes.data.categoryName, "Open");
    assert.equal(staffRes.data.categoryConfirmed, false);
    assert.deepEqual(staffRes.data.documents, stuRes.data.documents);
    const staffDocIssue = findBannedKeysOrText(staffRes.data.documents);
    assert.equal(staffDocIssue, null, staffDocIssue);
  });

  await runTest("SC student checklist adds Caste certificate and Caste validity + SC scholarship items", async () => {
    const res = await apiJson(baseUrl, "/api/student/journey", {
      token: scSession.token,
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.categoryName, "SC");
    assert.deepEqual(
      res.data.documents.admission.map((d) => d.name),
      EXPECTED_COMMON_ADMISSION,
    );
    assert.deepEqual(
      res.data.documents.scholarship.map((d) => ({
        name: d.name,
        isConditional: d.isConditional,
        note: d.note,
      })),
      [
        { name: "Income certificate (from Tahsildar)", isConditional: false, note: null },
        { name: "Domicile certificate", isConditional: false, note: null },
        { name: "Caste certificate", isConditional: false, note: null },
        { name: "Caste validity certificate", isConditional: true, note: "where required" },
      ],
    );
    assert.equal(findBannedKeysOrText(res.data), null);
  });

  await runTest("ST vs OBC scholarship overrides work and OBC admission adds Non-creamy layer certificate", async () => {
    const [stRes, obcRes] = await Promise.all([
      apiJson(baseUrl, "/api/student/journey", { token: stSession.token }),
      apiJson(baseUrl, "/api/student/journey", { token: obcSession.token }),
    ]);
    assert.equal(stRes.status, 200);
    assert.equal(obcRes.status, 200);

    const stValidity = stRes.data.documents.scholarship.find(
      (d) => d.name === "Caste validity certificate",
    );
    const obcValidity = obcRes.data.documents.scholarship.find(
      (d) => d.name === "Caste validity certificate",
    );
    assert.deepEqual(stValidity, {
      name: "Caste validity certificate",
      isConditional: true,
      note: "where required",
    });
    assert.deepEqual(obcValidity, {
      name: "Caste validity certificate",
      isConditional: false,
      note: null,
    });

    const obcAdm = obcRes.data.documents.admission;
    assert.deepEqual(
      obcAdm.map((d) => d.name),
      EXPECTED_COMMON_ADMISSION,
    );

    assert.deepEqual(
      obcRes.data.documents.scholarship.map((d) => ({
        name: d.name,
        isConditional: d.isConditional,
        note: d.note,
      })),
      [
        {
          name: "Income certificate",
          isConditional: false,
          note: "father; if the father has expired, the mother's with supporting documents",
        },
        { name: "Domicile certificate", isConditional: false, note: null },
        { name: "Caste certificate", isConditional: false, note: null },
        { name: "Caste validity certificate", isConditional: false, note: null },
        { name: "Non-creamy layer certificate", isConditional: false, note: null },
        {
          name: "Affidavit for students availing the MahaDBT scholarship",
          isConditional: false,
          note: null,
        },
      ],
    );
    assert.equal(findBannedKeysOrText(obcRes.data), null);
  });

  await runTest("Staff category change updates returned documents, and restores cleanly", async () => {
    const catList = await apiJson(baseUrl, "/api/staff/categories", { token: staffToken });
    const obcCat = catList.data.categories.find((c) => c.name === "OBC");
    const openCat = catList.data.categories.find((c) => c.name === "Open");

    try {
      const patchRes = await apiJson(
        baseUrl,
        `/api/staff/journeys/${openSession.trackingId}/category`,
        {
          method: "PATCH",
          token: staffToken,
          body: { categoryId: obcCat.id },
        },
      );
      assert.equal(patchRes.status, 200);

      const afterStudent = await apiJson(baseUrl, "/api/student/journey", {
        token: openSession.token,
      });
      assert.equal(afterStudent.data.categoryName, "OBC");
      assert.deepEqual(
        afterStudent.data.documents.admission.map((d) => d.name),
        EXPECTED_COMMON_ADMISSION,
      );
      assert.ok(
        afterStudent.data.documents.scholarship.some(
          (d) => d.name === "Non-creamy layer certificate",
        ),
      );

      const afterStaff = await apiJson(
        baseUrl,
        `/api/staff/journeys/${openSession.trackingId}`,
        { token: staffToken },
      );
      assert.equal(afterStaff.data.categoryName, "OBC");
      assert.deepEqual(afterStaff.data.documents, afterStudent.data.documents);
    } finally {
      const restoreRes = await apiJson(
        baseUrl,
        `/api/staff/journeys/${openSession.trackingId}/category`,
        {
          method: "PATCH",
          token: staffToken,
          body: { categoryId: openCat.id },
        },
      );
      assert.equal(restoreRes.status, 200);
    }
  });

  await runTest("categoryConfirmed tracks Stage 1 (Reception): false -> true -> false on reset", async () => {
    const before = await apiJson(baseUrl, "/api/student/journey", {
      token: openSession.token,
    });
    assert.equal(before.data.categoryName, "Open");
    assert.equal(before.data.categoryConfirmed, false);

    const completeRes = await apiJson(
      baseUrl,
      `/api/staff/journeys/${openSession.trackingId}/stages/${stage1Id}/complete`,
      { method: "POST", token: staffToken, body: {} },
    );
    assert.equal(completeRes.status, 200);

    const [afterCompleteStudent, afterCompleteStaff] = await Promise.all([
      apiJson(baseUrl, "/api/student/journey", { token: openSession.token }),
      apiJson(baseUrl, `/api/staff/journeys/${openSession.trackingId}`, {
        token: staffToken,
      }),
    ]);
    assert.equal(afterCompleteStudent.data.categoryConfirmed, true);
    assert.equal(afterCompleteStaff.data.categoryConfirmed, true);
    assert.equal(afterCompleteStudent.data.categoryName, "Open");

    const correctRes = await apiJson(
      baseUrl,
      `/api/staff/journeys/${openSession.trackingId}/stages/${stage1Id}/correct`,
      {
        method: "POST",
        token: staffToken,
        body: { reason: "Testing category confirmation reset after Stage 1 correction" },
      },
    );
    assert.equal(correctRes.status, 200);

    const [afterResetStudent, afterResetStaff] = await Promise.all([
      apiJson(baseUrl, "/api/student/journey", { token: openSession.token }),
      apiJson(baseUrl, `/api/staff/journeys/${openSession.trackingId}`, {
        token: staffToken,
      }),
    ]);
    assert.equal(afterResetStudent.data.categoryConfirmed, false);
    assert.equal(afterResetStaff.data.categoryConfirmed, false);
    assert.equal(afterResetStudent.data.categoryName, "Open");
    assert.equal(afterResetStaff.data.categoryName, "Open");
  });

  await runTest("Journey with no category returns only common admission items and empty scholarship list", async () => {
    await prisma.journey.update({
      where: { trackingId: openSession.trackingId },
      data: { categoryId: null },
    });

    const [stuRes, staffRes] = await Promise.all([
      apiJson(baseUrl, "/api/student/journey", { token: openSession.token }),
      apiJson(baseUrl, `/api/staff/journeys/${openSession.trackingId}`, {
        token: staffToken,
      }),
    ]);
    assert.equal(stuRes.status, 200);
    assert.equal(stuRes.data.categoryName, null);
    assert.equal(stuRes.data.categoryConfirmed, false);
    assert.deepEqual(
      stuRes.data.documents.admission.map((d) => d.name),
      EXPECTED_COMMON_ADMISSION,
    );
    assert.deepEqual(stuRes.data.documents.scholarship, []);
    assert.equal(findBannedKeysOrText(stuRes.data), null);

    assert.equal(staffRes.status, 200);
    assert.equal(staffRes.data.categoryName, null);
    assert.equal(staffRes.data.categoryConfirmed, false);
    assert.deepEqual(staffRes.data.documents, stuRes.data.documents);
  });
} finally {
  if (createdStudentIds.length > 0) {
    // Delete ActivityLog rows first (ActivityLog.journey has onDelete: Restrict).
    await prisma.activityLog.deleteMany({
      where: {
        journey: {
          admittedStudentId: { in: createdStudentIds },
        },
      },
    });
    await prisma.journey.deleteMany({
      where: { admittedStudentId: { in: createdStudentIds } },
    });
    await prisma.admittedStudent.updateMany({
      where: { id: { in: createdStudentIds } },
      data: { failedVerifyCount: 0, lockedUntil: null },
    });
  }
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await prisma.$disconnect();
}

const passed = results.filter((r) => r.ok).length;
console.log(`\n${passed}/${results.length} checklist tests passed.`);
if (passed !== results.length) {
  process.exit(1);
}
