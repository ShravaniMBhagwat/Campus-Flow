import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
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

async function request(baseUrl, route, { method = "GET", token, body, headers = {} } = {}) {
  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, headers: res.headers, data };
}

const seedPassword = process.env.SEED_PASSWORD;
assert.ok(seedPassword, "SEED_PASSWORD is required in backend/.env");

let server;
let maxAuditIdBefore = 0;
let createdStudentId = null;

try {
  const latestAudit = await prisma.adminAuditLog.findFirst({
    orderBy: { id: "desc" },
    select: { id: true },
  });
  maxAuditIdBefore = latestAudit?.id ?? 0;

  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const [adminLogin, staff1Login, staff2Login, dept, cat] = await Promise.all([
    request(baseUrl, "/api/auth/login", {
      method: "POST",
      body: { email: "admin@example.com", password: seedPassword },
    }),
    request(baseUrl, "/api/auth/login", {
      method: "POST",
      body: { email: "staff1@example.com", password: seedPassword },
    }),
    request(baseUrl, "/api/auth/login", {
      method: "POST",
      body: { email: "staff2@example.com", password: seedPassword },
    }),
    prisma.department.findFirst({ orderBy: { id: "asc" } }),
    prisma.admissionCategory.findFirst({ where: { isActive: true }, orderBy: { id: "asc" } }),
  ]);

  assert.equal(adminLogin.status, 200);
  assert.equal(staff1Login.status, 200);
  assert.equal(staff2Login.status, 200);
  const adminToken = adminLogin.data.token;
  const staff1Token = staff1Login.data.token;
  const staff2Token = staff2Login.data.token;

  await runTest("1. devTest route removed (returns 404)", async () => {
    const res = await request(baseUrl, "/api/dev-test/admin-only", { token: adminToken });
    assert.equal(res.status, 404);
    return "status=404";
  });

  await runTest("2. Weak JWT_SECRET and missing env var fail fast at startup", async () => {
    const weakRes = spawnSync(
      process.execPath,
      ["-e", "import('./src/config/env.js').catch(() => process.exit(1))"],
      {
        cwd: backendDir,
        env: {
          ...process.env,
          JWT_SECRET: "replace-with-at-least-32-char-random-secret",
        },
        encoding: "utf8",
      },
    );
    assert.notEqual(weakRes.status, 0, "Placeholder JWT_SECRET must fail startup");

    const lowEntropyRes = spawnSync(
      process.execPath,
      ["-e", "import('./src/config/env.js').catch(() => process.exit(1))"],
      {
        cwd: backendDir,
        env: {
          ...process.env,
          JWT_SECRET: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        },
        encoding: "utf8",
      },
    );
    assert.notEqual(lowEntropyRes.status, 0, "Low-entropy JWT_SECRET must fail startup");

    const missingRes = spawnSync(
      process.execPath,
      ["-e", "import('./src/config/env.js').catch(() => process.exit(1))"],
      {
        cwd: backendDir,
        env: {
          ...process.env,
          DATABASE_URL: "",
        },
        encoding: "utf8",
      },
    );
    assert.notEqual(missingRes.status, 0, "Missing DATABASE_URL must fail startup");
    return "placeholder, low-entropy, and missing env rejected";
  });

  await runTest("3. Authenticated rate limiters isolate two users on the same IP", async () => {
    const s1a = await request(baseUrl, "/api/staff/stages", { token: staff1Token });
    const s1b = await request(baseUrl, "/api/staff/stages", { token: staff1Token });
    const s2a = await request(baseUrl, "/api/staff/stages", { token: staff2Token });

    assert.equal(s1a.status, 200);
    assert.equal(s1b.status, 200);
    assert.equal(s2a.status, 200);

    const parseRemaining = (hdrs) => {
      const rl = hdrs.get("ratelimit") || "";
      const m = /(?:^|[;\s])(?:r|remaining)=(\d+)/.exec(rl);
      return m ? Number(m[1]) : null;
    };

    const r1a = parseRemaining(s1a.headers);
    const r1b = parseRemaining(s1b.headers);
    const r2a = parseRemaining(s2a.headers);
    assert.ok(r1a !== null && r1b !== null && r2a !== null, "RateLimit header must exist");
    assert.equal(r1b, r1a - 1, "Staff 1 bucket should decrement by 1");
    assert.ok(r2a > r1b, `Staff 2 on same IP should have fresh bucket (s2=${r2a}, s1=${r1b})`);
    return `staff1=${r1b}, staff2=${r2a}`;
  });

  await runTest("4. Production error logs keep frames/code/route without message, body, or query; CORS & trust proxy work", async () => {
    const script = `
      import http from 'node:http';
      process.env.NODE_ENV = 'production';
      const { default: prodApp } = await import('./src/app.js');
      const logs = [];
      const origErr = console.error;
      console.error = (...a) => logs.push(a.join(' '));
      const srv = await new Promise((r) => { const s = prodApp.listen(0, '127.0.0.1', () => r(s)); });
      const { port } = srv.address();
      const base = 'http://127.0.0.1:' + port;
      const badJsonRes = await fetch(base + '/api/auth/login?leakQuery=secretVal', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Origin': 'https://evil.example.net',
          'X-Forwarded-For': '203.0.113.55',
        },
        body: '{"bad":',
      });
      const badJsonBody = await badJsonRes.json();
      const corsHeaderBad = badJsonRes.headers.get('access-control-allow-origin');
      const goodCorsRes = await fetch(base + '/api/health', {
        headers: { 'Origin': process.env.FRONTEND_ORIGIN },
      });
      const corsHeaderGood = goodCorsRes.headers.get('access-control-allow-origin');
      const trustProxyVal = prodApp.get('trust proxy');
      await new Promise((r) => srv.close(r));
      console.error = origErr;
      console.log(JSON.stringify({ trustProxyVal, badJsonStatus: badJsonRes.status, badJsonBody, corsHeaderBad, corsHeaderGood, logs }));
      process.exit(0);
    `;
    const run = spawnSync(process.execPath, ["--input-type=module", "-e", script], {
      cwd: backendDir,
      env: { ...process.env, NODE_ENV: "production" },
      encoding: "utf8",
    });
    assert.equal(run.status, 0, run.stderr || "Prod check failed");
    const outLine = run.stdout.trim().split(/\r?\n/).pop();
    const parsed = JSON.parse(outLine);
    assert.equal(parsed.trustProxyVal, 1);
    assert.equal(parsed.badJsonStatus, 400);
    assert.equal(parsed.badJsonBody?.error?.code, "BAD_JSON");
    assert.equal(parsed.corsHeaderBad, null);
    assert.equal(parsed.corsHeaderGood, new URL(process.env.FRONTEND_ORIGIN).origin);
    const logBlob = parsed.logs.join("\n");
    assert.ok(logBlob.includes('"code":"BAD_JSON"'), "Log must keep error code");
    assert.ok(logBlob.includes('"frames"'), "Log must keep stack frames");
    assert.ok(!logBlob.includes("leakQuery"), "Log must not include query string");
    assert.ok(!logBlob.includes('{"bad":'), "Log must not include body");
    assert.ok(!logBlob.includes("Expected property name"), "Log must not include raw error message");
    return "trustProxy=1, strict CORS, sanitized stack log";
  });

  await runTest("5. Seed refuses --reset-checklists in production & preserves admin edits on re-run", async () => {
    const refused = spawnSync(
      process.execPath,
      ["prisma/seed.js", "--prod", "--reset-checklists"],
      {
        cwd: backendDir,
        env: {
          ...process.env,
          NODE_ENV: "production",
          SEED_ADMIN_PASSWORD: "AdminProdPassword99",
          SEED_STAFF_PASSWORD: "StaffProdPassword88",
        },
        encoding: "utf8",
      },
    );
    assert.notEqual(refused.status, 0, "--reset-checklists must fail in production");

    const origStage2 = await prisma.stage.findUnique({ where: { order: 2 } });
    const obcCat = await prisma.admissionCategory.findUnique({ where: { name: "OBC" } });
    const nclDoc = await prisma.documentItem.findFirst({
      where: { name: "Non-creamy layer certificate", kind: "ADMISSION" },
    });
    const origLink = await prisma.categoryDocument.findUnique({
      where: { categoryId_documentId: { categoryId: obcCat.id, documentId: nclDoc.id } },
    });

    try {
      await prisma.stage.update({
        where: { id: origStage2.id },
        data: { instructions: "Admin edited stage 2 instruction" },
      });
      if (origLink) {
        await prisma.categoryDocument.delete({
          where: { categoryId_documentId: { categoryId: obcCat.id, documentId: nclDoc.id } },
        });
      }

      execFileSync(process.execPath, ["prisma/seed.js"], {
        cwd: backendDir,
        env: { ...process.env, SEED_DUMMY_STUDENTS: "false" },
      });

      const afterStage2 = await prisma.stage.findUnique({ where: { order: 2 } });
      const afterLink = await prisma.categoryDocument.findUnique({
        where: { categoryId_documentId: { categoryId: obcCat.id, documentId: nclDoc.id } },
      });
      assert.equal(afterStage2.instructions, "Admin edited stage 2 instruction");
      assert.equal(afterLink, null, "Removed checklist link must stay removed on re-seed");
    } finally {
      await prisma.stage.update({
        where: { id: origStage2.id },
        data: { instructions: origStage2.instructions },
      });
      if (origLink) {
        await prisma.categoryDocument.upsert({
          where: { categoryId_documentId: { categoryId: obcCat.id, documentId: nclDoc.id } },
          update: {},
          create: {
            categoryId: obcCat.id,
            documentId: nclDoc.id,
            isConditionalOverride: origLink.isConditionalOverride,
            noteOverride: origLink.noteOverride,
          },
        });
      }
    }
    return "prod reset refused, stage & checklist edits preserved";
  });

  await runTest("6. Admin unlock clears CAP lockout, writes AdminAuditLog, rejects staff 403", async () => {
    const tempStudent = await prisma.admittedStudent.create({
      data: {
        capNumber: "HRDLOCK001",
        name: "Locked Test Student",
        course: "B.Tech",
        departmentId: dept.id,
        categoryId: cat.id,
        admissionRound: "Round 1",
        mobile: "9876543210",
        email: "locked.test@example.com",
        failedVerifyCount: 5,
        lockedUntil: new Date(Date.now() + 10 * 60 * 1000),
      },
    });
    createdStudentId = tempStudent.id;

    // Verify locked student appears with isLocked: true in /api/admin/students
    const listRes = await request(
      baseUrl,
      "/api/admin/students?search=Locked%20Test%20Student",
      { token: adminToken },
    );
    assert.equal(listRes.status, 200);
    const row = listRes.data.rows.find((r) => r.studentId === createdStudentId);
    assert.ok(row && row.isLocked === true, "Locked student must show isLocked: true");

    // Staff cannot unlock (403)
    const staffUnlock = await request(
      baseUrl,
      `/api/admin/students/${createdStudentId}/unlock`,
      { method: "POST", token: staff1Token },
    );
    assert.equal(staffUnlock.status, 403);

    // Admin unlocks (200)
    const adminUnlock = await request(
      baseUrl,
      `/api/admin/students/${createdStudentId}/unlock`,
      { method: "POST", token: adminToken },
    );
    assert.equal(adminUnlock.status, 200);
    assert.equal(adminUnlock.data.unlocked, true);

    const updatedStudent = await prisma.admittedStudent.findUnique({
      where: { id: createdStudentId },
    });
    assert.equal(updatedStudent.failedVerifyCount, 0);
    assert.equal(updatedStudent.lockedUntil, null);

    const audit = await prisma.adminAuditLog.findFirst({
      where: { id: { gt: maxAuditIdBefore }, action: "STUDENT_UNLOCKED" },
      orderBy: { id: "desc" },
    });
    assert.ok(audit, "STUDENT_UNLOCKED audit log must be written");
    assert.ok(!audit.summary.includes("HRDLOCK001"), "Audit log must not contain CAP");
    assert.ok(!audit.summary.includes("9876543210"), "Audit log must not contain mobile");
    return "staff=403, admin=200, audit logged cleanly";
  });
} finally {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  if (createdStudentId) {
    await prisma.journey.deleteMany({ where: { admittedStudentId: createdStudentId } });
    await prisma.admittedStudent.deleteMany({ where: { id: createdStudentId } });
  }
  await prisma.adminAuditLog.deleteMany({ where: { id: { gt: maxAuditIdBefore } } });
  await prisma.$disconnect();
}

const passedCount = results.filter((r) => r.passed).length;
console.log(`\nSummary: ${passedCount}/${results.length} passed`);
if (passedCount !== results.length) {
  process.exit(1);
}
