import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcrypt";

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

const results = [];
function record(name, passed, detail = "") {
  results.push({ name, passed });
  console.log(`[${passed ? "PASS" : "FAIL"}] ${name}${detail ? ` — ${detail}` : ""}`);
}

async function runTest(name, fn) {
  try {
    const detail = await fn();
    record(name, true, detail || "");
  } catch (err) {
    record(name, false, err.message);
  }
}

async function request(baseUrl, route, { method = "GET", token, body } = {}) {
  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

const seedPassword = process.env.SEED_PASSWORD;
assert.ok(seedPassword, "SEED_PASSWORD is required in backend/.env");

let server;
const createdUserIds = [];
const createdCategoryIds = [];
const createdDocumentIds = [];
const createdJourneyStudentIds = [];

let maxAuditIdBefore = 0;
let originalStage1 = null;
let originalStage3Loc = null;
let originalDept1 = null;
let originalStudentDept = null;
let originalGlobalPhone = null;

try {
  const latestAudit = await prisma.adminAuditLog.findFirst({
    orderBy: { id: "desc" },
    select: { id: true },
  });
  maxAuditIdBefore = latestAudit?.id ?? 0;

  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  // Login seeded admin and staff1
  const adminLogin = await request(baseUrl, "/api/auth/login", {
    method: "POST",
    body: { email: "admin@example.com", password: seedPassword },
  });
  assert.equal(adminLogin.status, 200);
  const adminToken = adminLogin.data.token;

  const staff1Login = await request(baseUrl, "/api/auth/login", {
    method: "POST",
    body: { email: "staff1@example.com", password: seedPassword },
  });
  assert.equal(staff1Login.status, 200);
  const staff1Token = staff1Login.data.token;

  // Pick a clean dummy student for student token + inactive category tests
  const testStudent = await prisma.admittedStudent.findFirst({
    where: { capNumber: { gte: "TEST001001", lte: "TEST001200" }, journey: null },
    orderBy: { capNumber: "desc" },
    select: { id: true, capNumber: true, mobile: true, departmentId: true, categoryId: true },
  });
  assert.ok(testStudent, "Need an unused TEST student");
  const last4 = testStudent.mobile.replace(/\D/g, "").slice(-4);
  const stuEnter = await request(baseUrl, "/api/student/enter", {
    method: "POST",
    body: { capNumber: testStudent.capNumber, mobileLast4: last4 },
  });
  assert.equal(stuEnter.status, 200);
  createdJourneyStudentIds.push(testStudent.id);
  const studentToken = stuEnter.data.token;
  const studentTrackingId = stuEnter.data.trackingId;

  // Capture originals for cleanup restoration
  const [st1, dept1, stuDept, gPhone] = await Promise.all([
    prisma.stage.findUnique({ where: { order: 1 } }),
    prisma.department.findFirst({ orderBy: { id: "asc" } }),
    prisma.department.findUnique({ where: { id: testStudent.departmentId } }),
    prisma.setting.findUnique({ where: { key: "coordinatorPhone" } }),
  ]);
  originalStage1 = st1;
  originalDept1 = dept1;
  originalStudentDept = stuDept;
  originalGlobalPhone = gPhone?.value ?? "To be confirmed";

  const st3 = await prisma.stage.findUnique({ where: { order: 3 } });
  originalStage3Loc = await prisma.stageLocation.findUnique({
    where: { stageId_departmentId: { stageId: st3.id, departmentId: dept1.id } },
  });

  await runTest("401/403 enforcement on management routes (no token, student, staff)", async () => {
    const routes = [
      "/api/admin/staff",
      "/api/admin/stages",
      "/api/admin/locations",
      "/api/admin/manage/categories",
      "/api/admin/documents",
      "/api/admin/audit-logs",
    ];
    for (const r of routes) {
      const noTok = await request(baseUrl, r);
      const stuTok = await request(baseUrl, r, { token: studentToken });
      const stfTok = await request(baseUrl, r, { token: staff1Token });
      assert.equal(noTok.status, 401, `no token ${r}`);
      assert.equal(stuTok.status, 401, `student token ${r}`);
      assert.equal(stfTok.status, 403, `staff token ${r}`);
    }
    return `checked=${routes.length} routes`;
  });

  let createdStaffId = null;
  const uniqueSuffix = Date.now();
  const staffEmailMixed = `  ManageTest.${uniqueSuffix}@Example.COM `;
  const staffEmailNorm = `managetest.${uniqueSuffix}@example.com`;
  const initialPass = "ManagePass#2026";
  const resetPass = "ResetPass#2026!";

  await runTest("Staff creation validation (10-72 bytes, role guard, duplicate 409, no passwordHash)", async () => {
    const tooShort = await request(baseUrl, "/api/admin/staff", {
      method: "POST",
      token: adminToken,
      body: { name: "Short Pass", email: `short.${uniqueSuffix}@example.com`, password: "short" },
    });
    assert.equal(tooShort.status, 400);

    const tooLong = await request(baseUrl, "/api/admin/staff", {
      method: "POST",
      token: adminToken,
      body: { name: "Long Pass", email: `long.${uniqueSuffix}@example.com`, password: "a".repeat(73) },
    });
    assert.equal(tooLong.status, 400);

    const roleRejected = await request(baseUrl, "/api/admin/staff", {
      method: "POST",
      token: adminToken,
      body: { name: "No Role", email: `role.${uniqueSuffix}@example.com`, password: initialPass, role: "ADMIN" },
    });
    assert.equal(roleRejected.status, 400);

    const created = await request(baseUrl, "/api/admin/staff", {
      method: "POST",
      token: adminToken,
      body: {
        name: "QA Test Staff",
        email: staffEmailMixed,
        password: initialPass,
        departmentId: dept1.id,
        stageIds: [st1.id, st3.id],
      },
    });
    assert.equal(created.status, 201);
    createdStaffId = created.data.user.id;
    createdUserIds.push(createdStaffId);
    assert.equal(created.data.user.email, staffEmailNorm);
    assert.equal(created.data.user.role, "STAFF");
    assert.equal("passwordHash" in created.data.user, false);
    assert.deepEqual(
      created.data.user.stages.map((s) => s.order),
      [1, 3],
    );

    const dup = await request(baseUrl, "/api/admin/staff", {
      method: "POST",
      token: adminToken,
      body: { name: "Dup Staff", email: staffEmailNorm.toUpperCase(), password: initialPass },
    });
    assert.equal(dup.status, 409);
    return `id=${createdStaffId}`;
  });

  await runTest("Staff edit rejects role change, updates stages, and warns when stage has 0 active staff", async () => {
    const roleEdit = await request(baseUrl, `/api/admin/staff/${createdStaffId}`, {
      method: "PATCH",
      token: adminToken,
      body: { role: "ADMIN" },
    });
    assert.equal(roleEdit.status, 400);

    const edited = await request(baseUrl, `/api/admin/staff/${createdStaffId}`, {
      method: "PATCH",
      token: adminToken,
      body: { name: "QA Test Staff Updated", departmentId: null, stageIds: [st3.id] },
    });
    assert.equal(edited.status, 200);
    assert.equal(edited.data.user.name, "QA Test Staff Updated");
    assert.equal(edited.data.user.departmentId, null);
    assert.deepEqual(edited.data.user.stages.map((s) => s.order), [3]);

    // Temporarily deactivate seeded stage-1 staff to trigger uncovered-stage warning, then restore
    const stage1Staff = await prisma.user.findUnique({ where: { email: "staff1@example.com" } });
    const deactSeeded = await request(baseUrl, `/api/admin/staff/${stage1Staff.id}/status`, {
      method: "PATCH",
      token: adminToken,
      body: { isActive: false },
    });
    assert.equal(deactSeeded.status, 200);
    assert.ok(
      deactSeeded.data.warnings.some((w) => w.stageOrder === 1),
      "Should warn when Step 1 has no active staff",
    );

    const reactSeeded = await request(baseUrl, `/api/admin/staff/${stage1Staff.id}/status`, {
      method: "PATCH",
      token: adminToken,
      body: { isActive: true },
    });
    assert.equal(reactSeeded.status, 200);
    return `warningsTriggered=true`;
  });

  await runTest("Password reset invalidates old tokens immediately and never leaks password", async () => {
    const login1 = await request(baseUrl, "/api/auth/login", {
      method: "POST",
      body: { email: staffEmailNorm, password: initialPass },
    });
    assert.equal(login1.status, 200);
    const oldToken = login1.data.token;

    const resetRes = await request(baseUrl, `/api/admin/staff/${createdStaffId}/reset-password`, {
      method: "POST",
      token: adminToken,
      body: { password: resetPass },
    });
    assert.equal(resetRes.status, 200);

    const oldMe = await request(baseUrl, "/api/auth/me", { token: oldToken });
    assert.equal(oldMe.status, 401);

    const oldPassLogin = await request(baseUrl, "/api/auth/login", {
      method: "POST",
      body: { email: staffEmailNorm, password: initialPass },
    });
    assert.equal(oldPassLogin.status, 401);

    const newPassLogin = await request(baseUrl, "/api/auth/login", {
      method: "POST",
      body: { email: staffEmailNorm, password: resetPass },
    });
    assert.equal(newPassLogin.status, 200);
    return `oldTokenStatus=${oldMe.status}`;
  });

  await runTest("Deactivated staff token fails immediately; atomic last-active-admin guard blocks removing all admins", async () => {
    const loginRes = await request(baseUrl, "/api/auth/login", {
      method: "POST",
      body: { email: staffEmailNorm, password: resetPass },
    });
    assert.equal(loginRes.status, 200);
    const liveToken = loginRes.data.token;

    const deactRes = await request(baseUrl, `/api/admin/staff/${createdStaffId}/status`, {
      method: "PATCH",
      token: adminToken,
      body: { isActive: false },
    });
    assert.equal(deactRes.status, 200);

    const meAfter = await request(baseUrl, "/api/auth/me", { token: liveToken });
    assert.equal(meAfter.status, 401);

    // Single active admin cannot be deactivated
    const seededAdmin = await prisma.user.findUnique({ where: { email: "admin@example.com" } });
    const lastAdminBlock = await request(baseUrl, `/api/admin/staff/${seededAdmin.id}/status`, {
      method: "PATCH",
      token: adminToken,
      body: { isActive: false },
    });
    assert.equal(lastAdminBlock.status, 409);
    assert.equal(lastAdminBlock.data?.error?.code, "LAST_ACTIVE_ADMIN");

    // Atomic race test with 2 active admins: 2 simultaneous deactivate calls -> 1x 200, 1x 409
    const tempAdminHash = await bcrypt.hash("TempAdminPass#2026", 10);
    const tempAdmin = await prisma.user.create({
      data: {
        name: "Temp Admin Race",
        email: `tempadmin.${uniqueSuffix}@example.com`,
        passwordHash: tempAdminHash,
        role: "ADMIN",
        isActive: true,
      },
    });
    createdUserIds.push(tempAdmin.id);

    const [r1, r2] = await Promise.all([
      request(baseUrl, `/api/admin/staff/${seededAdmin.id}/status`, {
        method: "PATCH",
        token: adminToken,
        body: { isActive: false },
      }),
      request(baseUrl, `/api/admin/staff/${tempAdmin.id}/status`, {
        method: "PATCH",
        token: adminToken,
        body: { isActive: false },
      }),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [200, 409]);

    // Ensure seeded admin is active again before continuing
    await prisma.user.update({ where: { id: seededAdmin.id }, data: { isActive: true } });
    return `raceStatuses=${statuses.join(",")}`;
  });

  await runTest("Stage editing forbids order edit and enforces Stage 8 required reference", async () => {
    const orderEdit = await request(baseUrl, `/api/admin/stages/${st1.id}`, {
      method: "PATCH",
      token: adminToken,
      body: { order: 2 },
    });
    assert.equal(orderEdit.status, 400);

    const st8 = await prisma.stage.findUnique({ where: { order: 8 } });
    const disableSt8Ref = await request(baseUrl, `/api/admin/stages/${st8.id}`, {
      method: "PATCH",
      token: adminToken,
      body: { requiresReference: false },
    });
    assert.equal(disableSt8Ref.status, 400);
    assert.equal(disableSt8Ref.data?.error?.code, "STAGE8_REFERENCE_REQUIRED");

    const editSt1 = await request(baseUrl, `/api/admin/stages/${st1.id}`, {
      method: "PATCH",
      token: adminToken,
      body: {
        name: "Reception Counter QA",
        defaultLocation: "Ground Floor Main Hall",
        instructions: "Collect form at counter A.",
      },
    });
    assert.equal(editSt1.status, 200);
    assert.equal(editSt1.data.stage.name, "Reception Counter QA");
    return `stage8Blocked=true`;
  });

  await runTest("Department Stage 3/5 locations, dept phone, and global fallback reflect in student journey", async () => {
    const st2 = await prisma.stage.findUnique({ where: { order: 2 } });
    const badLoc = await request(baseUrl, "/api/admin/stage-locations", {
      method: "PUT",
      token: adminToken,
      body: { stageId: st2.id, departmentId: dept1.id, text: "Invalid stage" },
    });
    assert.equal(badLoc.status, 400);

    const goodLoc = await request(baseUrl, "/api/admin/stage-locations", {
      method: "PUT",
      token: adminToken,
      body: { stageId: st3.id, departmentId: dept1.id, text: "CS Block, Room 304 (QA)" },
    });
    assert.equal(goodLoc.status, 200);

    const deptPhoneRes = await request(
      baseUrl,
      `/api/admin/departments/${testStudent.departmentId}/coordinator-phone`,
      { method: "PATCH", token: adminToken, body: { coordinatorPhone: "+91 00000 12345" } },
    );
    assert.equal(deptPhoneRes.status, 200);

    const globalPhoneRes = await request(baseUrl, "/api/admin/settings/coordinator-phone", {
      method: "PATCH",
      token: adminToken,
      body: { value: "+91 00000 99999" },
    });
    assert.equal(globalPhoneRes.status, 200);

    const stuJourney = await request(baseUrl, "/api/student/journey", { token: studentToken });
    assert.equal(stuJourney.status, 200);
    assert.equal(stuJourney.data.coordinatorPhone, "+91 00000 12345");
    const step3Data = stuJourney.data.stages.find((s) => s.order === 3);
    if (testStudent.departmentId === dept1.id) {
      assert.equal(step3Data.location, "CS Block, Room 304 (QA)");
    }

    // Clear dept phone -> verify fallback to global Setting
    await request(
      baseUrl,
      `/api/admin/departments/${testStudent.departmentId}/coordinator-phone`,
      { method: "PATCH", token: adminToken, body: { coordinatorPhone: null } },
    );
    const stuFallback = await request(baseUrl, "/api/student/journey", { token: studentToken });
    assert.equal(stuFallback.data.coordinatorPhone, "+91 00000 99999");
    return `fallbackVerified=true`;
  });

  await runTest("Categories & documents: no DELETE, duplicate 409, deactivation hides inactive while preserving history", async () => {
    const delCat = await request(baseUrl, "/api/admin/categories/1", {
      method: "DELETE",
      token: adminToken,
    });
    const delDoc = await request(baseUrl, "/api/admin/documents/1", {
      method: "DELETE",
      token: adminToken,
    });
    assert.equal(delCat.status, 404);
    assert.equal(delDoc.status, 404);

    const catName = `QA Temp Category ${uniqueSuffix}`;
    const catRes = await request(baseUrl, "/api/admin/categories", {
      method: "POST",
      token: adminToken,
      body: { name: catName },
    });
    assert.equal(catRes.status, 201);
    const catId = catRes.data.category.id;
    createdCategoryIds.push(catId);

    const catDup = await request(baseUrl, "/api/admin/categories", {
      method: "POST",
      token: adminToken,
      body: { name: catName.toLowerCase() },
    });
    assert.equal(catDup.status, 409);

    const docName = `QA Temp Doc ${uniqueSuffix}`;
    const docRes = await request(baseUrl, "/api/admin/documents", {
      method: "POST",
      token: adminToken,
      body: {
        name: docName,
        kind: "ADMISSION",
        appliesToAll: false,
        isConditional: true,
        note: "QA test note",
        sortOrder: 99,
      },
    });
    assert.equal(docRes.status, 201);
    const docId = docRes.data.document.id;
    createdDocumentIds.push(docId);

    const docDup = await request(baseUrl, "/api/admin/documents", {
      method: "POST",
      token: adminToken,
      body: {
        name: docName.toUpperCase(),
        kind: "ADMISSION",
        sortOrder: 100,
      },
    });
    assert.equal(docDup.status, 409);

    // Link doc to temp category, assign temp category to journey via staff1
    const linkRes = await request(baseUrl, `/api/admin/categories/${catId}/documents`, {
      method: "PUT",
      token: adminToken,
      body: {
        items: [{ documentId: docId, isConditionalOverride: false, noteOverride: "Required override" }],
      },
    });
    assert.equal(linkRes.status, 200);

    const assignCat = await request(baseUrl, `/api/staff/journeys/${studentTrackingId}/category`, {
      method: "PATCH",
      token: staff1Token,
      body: { categoryId: catId },
    });
    assert.equal(assignCat.status, 200);

    const stuWithDoc = await request(baseUrl, "/api/student/journey", { token: studentToken });
    assert.equal(stuWithDoc.data.categoryName, catName);
    assert.ok(stuWithDoc.data.documents.admission.some((d) => d.name === docName));

    // Deactivate document -> hidden from checklists
    const deactDoc = await request(baseUrl, `/api/admin/documents/${docId}`, {
      method: "PATCH",
      token: adminToken,
      body: { isActive: false },
    });
    assert.equal(deactDoc.status, 200);

    const stuAfterDocDeact = await request(baseUrl, "/api/student/journey", { token: studentToken });
    assert.equal(stuAfterDocDeact.data.documents.admission.some((d) => d.name === docName), false);

    // Deactivate category -> existing journey keeps categoryName, staff cannot newly select it
    const deactCat = await request(baseUrl, `/api/admin/categories/${catId}`, {
      method: "PATCH",
      token: adminToken,
      body: { isActive: false },
    });
    assert.equal(deactCat.status, 200);

    const stuAfterCatDeact = await request(baseUrl, "/api/student/journey", { token: studentToken });
    assert.equal(stuAfterCatDeact.data.categoryName, catName);

    const staffCats = await request(baseUrl, "/api/staff/categories", { token: staff1Token });
    assert.equal(staffCats.data.categories.some((c) => c.id === catId), false);

    // Try assigning inactive category -> 409 CATEGORY_INACTIVE
    const openCat = staffCats.data.categories.find((c) => c.name === "Open");
    await request(baseUrl, `/api/staff/journeys/${studentTrackingId}/category`, {
      method: "PATCH",
      token: staff1Token,
      body: { categoryId: openCat.id },
    });
    const assignInactive = await request(baseUrl, `/api/staff/journeys/${studentTrackingId}/category`, {
      method: "PATCH",
      token: staff1Token,
      body: { categoryId: catId },
    });
    assert.equal(assignInactive.status, 409);
    assert.equal(assignInactive.data?.error?.code, "CATEGORY_INACTIVE");
    return `inactiveCategoryBlocked=true`;
  });

  await runTest("GET /api/admin/staff orders by assigned stage number then numeric name (staff2 before staff10)", async () => {
    const [s10Res, s2Res] = await Promise.all([
      request(baseUrl, "/api/admin/staff", {
        method: "POST",
        token: adminToken,
        body: {
          name: "QA Sort Staff 10",
          email: `qa.list.staff10.${uniqueSuffix}@example.com`,
          password: initialPass,
          stageIds: [st1.id],
        },
      }),
      request(baseUrl, "/api/admin/staff", {
        method: "POST",
        token: adminToken,
        body: {
          name: "QA Sort Staff 2",
          email: `qa.list.staff2.${uniqueSuffix}@example.com`,
          password: initialPass,
          stageIds: [st1.id],
        },
      }),
    ]);
    assert.equal(s10Res.status, 201);
    assert.equal(s2Res.status, 201);
    createdUserIds.push(s10Res.data.user.id, s2Res.data.user.id);

    const listRes = await request(baseUrl, "/api/admin/staff", { token: adminToken });
    assert.equal(listRes.status, 200);
    const list = listRes.data.users || [];
    const idx2 = list.findIndex((u) => u.id === s2Res.data.user.id);
    const idx10 = list.findIndex((u) => u.id === s10Res.data.user.id);
    const idxStage2 = list.findIndex((u) => u.stages?.[0]?.order === 2);
    const idxStage10 = list.findIndex((u) => u.stages?.[0]?.order === 10);
    assert.ok(idx2 !== -1 && idx10 !== -1);
    assert.ok(idx2 < idx10, `Expected staff2 (${idx2}) before staff10 (${idx10})`);
    assert.ok(idx10 < idxStage2 && idxStage2 < idxStage10, "Expected stage 1 before stage 2 before stage 10");
    return `order=[${idx2},${idx10},${idxStage2},${idxStage10}]`;
  });

  await runTest("AdminAuditLog records changes cleanly without passwords or hashes", async () => {
    const auditRes = await request(baseUrl, "/api/admin/audit-logs?page=1&pageSize=50", {
      token: adminToken,
    });
    assert.equal(auditRes.status, 200);
    const rows = auditRes.data.rows.filter((r) => r.id > maxAuditIdBefore);
    assert.ok(rows.length >= 10, `Expected >= 10 audit rows, got ${rows.length}`);
    const serialized = JSON.stringify(rows);
    assert.equal(serialized.includes(initialPass), false);
    assert.equal(serialized.includes(resetPass), false);
    assert.equal(serialized.includes("passwordHash"), false);
    return `auditCount=${rows.length}`;
  });
} finally {
  // 1. Delete test journeys & restore student state
  if (createdJourneyStudentIds.length > 0) {
    await prisma.activityLog.deleteMany({
      where: { journey: { admittedStudentId: { in: createdJourneyStudentIds } } },
    });
    await prisma.journey.deleteMany({
      where: { admittedStudentId: { in: createdJourneyStudentIds } },
    });
    await prisma.admittedStudent.updateMany({
      where: { id: { in: createdJourneyStudentIds } },
      data: { failedVerifyCount: 0, lockedUntil: null },
    });
  }

  // 2. Restore original stage, location, department phone, global fallback
  if (originalStage1) {
    await prisma.stage.update({
      where: { id: originalStage1.id },
      data: {
        name: originalStage1.name,
        defaultLocation: originalStage1.defaultLocation,
        instructions: originalStage1.instructions,
        requiresReference: originalStage1.requiresReference,
        referenceLabel: originalStage1.referenceLabel,
      },
    });
  }
  if (originalDept1) {
    await prisma.department.update({
      where: { id: originalDept1.id },
      data: { coordinatorPhone: originalDept1.coordinatorPhone },
    });
  }
  if (originalStudentDept && originalStudentDept.id !== originalDept1?.id) {
    await prisma.department.update({
      where: { id: originalStudentDept.id },
      data: { coordinatorPhone: originalStudentDept.coordinatorPhone },
    });
  }
  if (originalStage3Loc) {
    await prisma.stageLocation.update({
      where: { id: originalStage3Loc.id },
      data: { text: originalStage3Loc.text },
    });
  }
  if (originalGlobalPhone !== null) {
    await prisma.setting.upsert({
      where: { key: "coordinatorPhone" },
      update: { value: originalGlobalPhone },
      create: { key: "coordinatorPhone", value: originalGlobalPhone },
    });
  }

  // 3. Delete test AdminAuditLog rows BEFORE deleting test users (FK Restrict)
  await prisma.adminAuditLog.deleteMany({
    where: { id: { gt: maxAuditIdBefore } },
  });

  // 4. Delete test categories/documents/users created by this test only
  if (createdCategoryIds.length > 0) {
    await prisma.categoryDocument.deleteMany({
      where: { categoryId: { in: createdCategoryIds } },
    });
    await prisma.admissionCategory.deleteMany({
      where: { id: { in: createdCategoryIds } },
    });
  }
  if (createdDocumentIds.length > 0) {
    await prisma.documentItem.deleteMany({
      where: { id: { in: createdDocumentIds } },
    });
  }
  if (createdUserIds.length > 0) {
    await prisma.user.deleteMany({
      where: { id: { in: createdUserIds } },
    });
  }

  // Ensure seeded admin and staff1 remain active
  await prisma.user.updateMany({
    where: { email: { in: ["admin@example.com", "staff1@example.com"] } },
    data: { isActive: true },
  });

  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await prisma.$disconnect();
}

const passedCount = results.filter((r) => r.passed).length;
console.log(`\nSummary: ${passedCount}/${results.length} passed`);
if (passedCount !== results.length) {
  process.exit(1);
}
