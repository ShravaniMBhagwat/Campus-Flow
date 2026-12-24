import assert from "node:assert/strict";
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
    const loc = err.stack?.split("\n").find((l) => l.includes("test-import.js"))?.trim() || "";
    record(name, false, `${err.message}${loc ? ` (${loc})` : ""}`);
  }
}

// Pure-Node STORE-mode ZIP builder to craft minimal real .xlsx files without extra packages.
const CRC_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    tbl[i] = c >>> 0;
  }
  return tbl;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildColName(idx) {
  let n = idx + 1;
  let out = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function buildMinimalXlsx(rows) {
  const sheetRowsXml = rows
    .map((cells, rIdx) => {
      const rNum = rIdx + 1;
      const cellsXml = cells
        .map((cell, cIdx) => {
          const ref = `${buildColName(cIdx)}${rNum}`;
          if (typeof cell === "number") {
            return `<c r="${ref}"><v>${cell}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(cell)}</t></is></c>`;
        })
        .join("");
      return `<row r="${rNum}">${cellsXml}</row>`;
    })
    .join("");

  const files = [
    {
      name: "[Content_Types].xml",
      data: Buffer.from(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
          `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
          `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
          `<Default Extension="xml" ContentType="application/xml"/>` +
          `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
          `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
          `</Types>`,
      ),
    },
    {
      name: "_rels/.rels",
      data: Buffer.from(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
          `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
          `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
          `</Relationships>`,
      ),
    },
    {
      name: "xl/workbook.xml",
      data: Buffer.from(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
          `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
          `<sheets><sheet name="Students" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      ),
    },
    {
      name: "xl/_rels/workbook.xml.rels",
      data: Buffer.from(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
          `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
          `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>` +
          `</Relationships>`,
      ),
    },
    {
      name: "xl/worksheets/sheet1.xml",
      data: Buffer.from(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
          `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
          `<sheetData>${sheetRowsXml}</sheetData></worksheet>`,
      ),
    },
  ];

  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const nameBuf = Buffer.from(file.name, "utf8");
    const crc = crc32(file.data);
    const size = file.data.length;

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(0, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(size, 18);
    localHeader.writeUInt32LE(size, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(size, 20);
    centralHeader.writeUInt32LE(size, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    localParts.push(localHeader, nameBuf, file.data);
    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + size;
  }

  const centralBuf = Buffer.concat(centralParts);
  const endRecord = Buffer.alloc(22);
  endRecord.writeUInt32LE(0x06054b50, 0);
  endRecord.writeUInt16LE(0, 4);
  endRecord.writeUInt16LE(0, 6);
  endRecord.writeUInt16LE(files.length, 8);
  endRecord.writeUInt16LE(files.length, 10);
  endRecord.writeUInt32LE(centralBuf.length, 12);
  endRecord.writeUInt32LE(offset, 16);
  endRecord.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, endRecord]);
}

async function uploadFile(baseUrl, route, { token, filename, buffer, mimeType }) {
  const form = new FormData();
  const blob = new Blob([buffer], { type: mimeType });
  form.append("file", blob, filename);

  const res = await fetch(`${baseUrl}${route}`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

async function jsonRequest(baseUrl, route, { method = "GET", body } = {}) {
  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : {},
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

const HEADER =
  "Student Name,CAP Admission Number,Course,Branch,Category,Admission Round,Mobile Number,Email ID";

const seedPassword = process.env.SEED_PASSWORD;
assert.ok(seedPassword, "SEED_PASSWORD is required in backend/.env");

let server;
let maxAuditIdBefore = 0;
let inactiveCategoryId = null;
const testCapPrefix = "IMP";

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

  const [adminLogin, staffLogin, departments, activeCategories, existingJourneyStudent] =
    await Promise.all([
      jsonRequest(baseUrl, "/api/auth/login", {
        method: "POST",
        body: { email: "admin@example.com", password: seedPassword },
      }),
      jsonRequest(baseUrl, "/api/auth/login", {
        method: "POST",
        body: { email: "staff1@example.com", password: seedPassword },
      }),
      prisma.department.findMany({ orderBy: { id: "asc" }, take: 2 }),
      prisma.admissionCategory.findMany({
        where: { isActive: true },
        orderBy: { id: "asc" },
        take: 2,
      }),
      prisma.admittedStudent.findFirst({
        where: { journey: { isNot: null } },
        select: {
          id: true,
          capNumber: true,
          categoryId: true,
          journey: {
            select: {
              id: true,
              trackingId: true,
              categoryId: true,
              journeyStages: { orderBy: { stageId: "asc" }, select: { status: true } },
            },
          },
        },
      }),
    ]);

  assert.equal(adminLogin.status, 200, "Admin login must succeed");
  assert.equal(staffLogin.status, 200, "Staff login must succeed");
  assert.ok(departments.length >= 2, "Need at least 2 departments");
  assert.ok(activeCategories.length >= 2, "Need at least 2 active categories");

  const adminToken = adminLogin.data.token;
  const staffToken = staffLogin.data.token;
  const deptA = departments[0];
  const deptB = departments[1];
  const catA = activeCategories[0];
  const catB = activeCategories[1];

  const inactiveCat = await prisma.admissionCategory.upsert({
    where: { name: "IMP_INACTIVE_CAT_TEST" },
    update: { isActive: false },
    create: { name: "IMP_INACTIVE_CAT_TEST", isActive: false },
  });
  inactiveCategoryId = inactiveCat.id;

  await runTest("1. Auth & Role: unauthenticated 401 and staff 403 on preview & confirm", async () => {
    const csv = Buffer.from(`${HEADER}\nTest One,IMP000001,B.Tech,${deptA.name},${catA.name},Round 1,9876543210,imp1@example.com\n`);
    const u1 = await uploadFile(baseUrl, "/api/admin/students/import/preview", {
      filename: "t.csv",
      buffer: csv,
      mimeType: "text/csv",
    });
    assert.equal(u1.status, 401);

    const s1 = await uploadFile(baseUrl, "/api/admin/students/import/preview", {
      token: staffToken,
      filename: "t.csv",
      buffer: csv,
      mimeType: "text/csv",
    });
    assert.equal(s1.status, 403);

    const s2 = await uploadFile(baseUrl, "/api/admin/students/import", {
      token: staffToken,
      filename: "t.csv",
      buffer: csv,
      mimeType: "text/csv",
    });
    assert.equal(s2.status, 403);
    return "401 unauth, 403 staff";
  });

  await runTest("2. Bad rows, unknown Branch/Category, inactive Category, duplicate CAP block confirm", async () => {
    const badCsv = Buffer.from(
      [
        HEADER,
        `Valid Row, imp 000001 ,B.Tech,${deptA.name},${catA.name},Round 1,+91 98765 43210,one@example.com`,
        `Dup Cap,IMP000001,B.Tech,${deptA.name},${catA.name},Round 1,9876543211,dup@example.com`,
        `Unknown Branch,IMP000002,B.Tech,NoSuchBranch,${catA.name},Round 1,9876543212,b@example.com`,
        `Unknown Cat,IMP000003,B.Tech,${deptA.name},NoSuchCat,Round 1,9876543213,c@example.com`,
        `Inactive Cat,IMP000004,B.Tech,${deptA.name},IMP_INACTIVE_CAT_TEST,Round 1,9876543214,d@example.com`,
        `Bad Mobile Email,IMP000005,B.Tech,${deptA.name},${catA.name},Round 1,12345,bad-email`,
        `,BADCAP!,B.Tech,${deptA.name},${catA.name},Round 1,9876543216,e@example.com`,
      ].join("\n"),
    );

    const prev = await uploadFile(baseUrl, "/api/admin/students/import/preview", {
      token: adminToken,
      filename: "bad.csv",
      buffer: badCsv,
      mimeType: "text/csv",
    });
    assert.equal(prev.status, 200);
    assert.equal(prev.data.canConfirm, false);
    assert.equal(prev.data.summary.newCount, 1);
    assert.ok(prev.data.summary.errorCount >= 7, `Expected >=7 errors, got ${prev.data.summary.errorCount}`);

    // Confirm must be blocked with 400 and create 0 rows
    const conf = await uploadFile(baseUrl, "/api/admin/students/import", {
      token: adminToken,
      filename: "bad.csv",
      buffer: badCsv,
      mimeType: "text/csv",
    });
    assert.equal(conf.status, 400);
    assert.equal(conf.data?.error?.code, "VALIDATION_FAILED");

    const countInDb = await prisma.admittedStudent.count({
      where: { capNumber: { startsWith: testCapPrefix } },
    });
    assert.equal(countInDb, 0, "All-or-nothing must not write when errors exist");

    // Ensure unknown branch/category were never created
    assert.equal(await prisma.department.count({ where: { name: "NoSuchBranch" } }), 0);
    assert.equal(await prisma.admissionCategory.count({ where: { name: "NoSuchCat" } }), 0);
    return `${prev.data.summary.errorCount} errors caught, confirm blocked`;
  });

  await runTest("3. CSV import + repeat import preserves failedVerifyCount/lockedUntil + AdminAuditLog", async () => {
    const csv1 = Buffer.from(
      [
        HEADER,
        `Student Alpha, imp 000101 ,B.Tech,${deptA.code},${catA.name},CAP Round 1,+91-9876543210,alpha@example.com`,
        `Student Beta,IMP000102,B.Tech,${deptB.name},${catB.name},CAP Round 1,919123456789,beta@example.com`,
      ].join("\n"),
    );

    const prev1 = await uploadFile(baseUrl, "/api/admin/students/import/preview", {
      token: adminToken,
      filename: "step1.csv",
      buffer: csv1,
      mimeType: "text/csv",
    });
    assert.equal(prev1.status, 200);
    assert.equal(prev1.data.canConfirm, true);
    assert.equal(prev1.data.summary.newCount, 2);

    const conf1 = await uploadFile(baseUrl, "/api/admin/students/import", {
      token: adminToken,
      filename: "step1.csv",
      buffer: csv1,
      mimeType: "text/csv",
    });
    assert.equal(conf1.status, 200);
    assert.equal(conf1.data.summary.newCount, 2);

    // Simulate failed verification state on IMP000101 that must NOT be reset by re-import
    const lockUntil = new Date(Date.now() + 10 * 60 * 1000);
    await prisma.admittedStudent.update({
      where: { capNumber: "IMP000101" },
      data: { failedVerifyCount: 3, lockedUntil: lockUntil },
    });

    // Repeat import updating name & round for IMP000101 + adding IMP000103
    const csv2 = Buffer.from(
      [
        HEADER,
        `Student Alpha Updated,IMP000101,B.Tech,${deptB.name},${catB.name},CAP Round 2,9876543299,alpha.new@example.com`,
        `Student Gamma,IMP000103,B.Tech,${deptA.name},${catA.name},CAP Round 2,9988776655,gamma@example.com`,
      ].join("\n"),
    );

    const conf2 = await uploadFile(baseUrl, "/api/admin/students/import", {
      token: adminToken,
      filename: "step2.csv",
      buffer: csv2,
      mimeType: "text/csv",
    });
    assert.equal(conf2.status, 200);
    assert.equal(conf2.data.summary.newCount, 1);
    assert.equal(conf2.data.summary.updatedCount, 1);

    const updatedAlpha = await prisma.admittedStudent.findUnique({
      where: { capNumber: "IMP000101" },
    });
    assert.equal(updatedAlpha.name, "Student Alpha Updated");
    assert.equal(updatedAlpha.mobile, "9876543299");
    assert.equal(updatedAlpha.failedVerifyCount, 3, "Must preserve failedVerifyCount");
    assert.ok(updatedAlpha.lockedUntil !== null, "Must preserve lockedUntil");

    const latestLog = await prisma.adminAuditLog.findFirst({
      orderBy: { id: "desc" },
    });
    assert.equal(latestLog.action, "STUDENTS_IMPORTED");
    assert.ok(!latestLog.summary.includes("IMP000101"), "Audit summary must not contain CAP");
    assert.ok(!latestLog.newValue.includes("9876543299"), "Audit payload must not contain mobile");
    return "created, updated with lock preserved, audited without PII";
  });

  await runTest("4. Real .xlsx import with numeric mobile cells", async () => {
    const xlsxBuf = buildMinimalXlsx([
      [
        "Student Name",
        "CAP Admission Number",
        "Course",
        "Branch",
        "Category",
        "Admission Round",
        "Mobile Number",
        "Email ID",
      ],
      [
        "Excel Student",
        "IMP000201",
        "B.Tech",
        deptA.name,
        catA.name,
        "CAP Round 1",
        919800112233,
        "xlsx@example.com",
      ],
    ]);

    const res = await uploadFile(baseUrl, "/api/admin/students/import", {
      token: adminToken,
      filename: "students.xlsx",
      buffer: xlsxBuf,
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.summary.newCount, 1);

    const saved = await prisma.admittedStudent.findUnique({
      where: { capNumber: "IMP000201" },
    });
    assert.equal(saved.mobile, "9800112233");
    return ".xlsx numeric cell stripped 91 -> 10 digits";
  });

  await runTest("5. Existing journey protection (skip + report conflict + race re-check inside tx)", async () => {
    if (existingJourneyStudent) {
      const csvExisting = Buffer.from(
        [
          HEADER,
          `Tamper Journey Student,${existingJourneyStudent.capNumber},B.Tech,${deptB.name},${catB.name},Round 9,9999999999,tamper@example.com`,
          `New Coexisting,IMP000301,B.Tech,${deptA.name},${catA.name},Round 1,9876500001,co@example.com`,
        ].join("\n"),
      );
      const res = await uploadFile(baseUrl, "/api/admin/students/import", {
        token: adminToken,
        filename: "journey.csv",
        buffer: csvExisting,
        mimeType: "text/csv",
      });
      assert.equal(res.status, 200);
      assert.equal(res.data.summary.skippedCount, 1);
      assert.equal(res.data.summary.newCount, 1);
      assert.equal(res.data.conflicts.length, 1);

      const afterStudent = await prisma.admittedStudent.findUnique({
        where: { id: existingJourneyStudent.id },
        include: {
          journey: {
            include: { journeyStages: { orderBy: { stageId: "asc" } } },
          },
        },
      });
      assert.equal(afterStudent.categoryId, existingJourneyStudent.categoryId);
      assert.equal(afterStudent.journey.categoryId, existingJourneyStudent.journey.categoryId);
      assert.deepEqual(
        afterStudent.journey.journeyStages.map((s) => s.status),
        existingJourneyStudent.journey.journeyStages.map((s) => s.status),
      );
    }

    // Race check: student has NO journey during preview, then starts journey before confirm!
    const raceCsv = Buffer.from(
      [
        HEADER,
        `Race Student Updated,IMP000103,B.Tech,${deptB.name},${catB.name},CAP Round 3,9000000001,race@example.com`,
      ].join("\n"),
    );
    const racePreview = await uploadFile(baseUrl, "/api/admin/students/import/preview", {
      token: adminToken,
      filename: "race.csv",
      buffer: raceCsv,
      mimeType: "text/csv",
    });
    assert.equal(racePreview.status, 200);
    assert.equal(racePreview.data.summary.updatedCount, 1);

    // Student IMP000103 enters via /api/student/enter before confirm
    const enter = await jsonRequest(baseUrl, "/api/student/enter", {
      method: "POST",
      body: { capNumber: "IMP000103", mobileLast4: "6655" },
    });
    assert.equal(enter.status, 200);

    const raceConfirm = await uploadFile(baseUrl, "/api/admin/students/import", {
      token: adminToken,
      filename: "race.csv",
      buffer: raceCsv,
      mimeType: "text/csv",
    });
    assert.equal(raceConfirm.status, 200);
    assert.equal(raceConfirm.data.summary.skippedCount, 1);
    assert.equal(raceConfirm.data.summary.updatedCount, 0);
    assert.equal(raceConfirm.data.conflicts.length, 1);
    return "Existing journey + mid-flight journey race skipped cleanly";
  });

  await runTest("6. Size limit (>5 MB -> 413) and Row limit (>5,000 rows -> 400)", async () => {
    const bigBuf = Buffer.alloc(5 * 1024 * 1024 + 128, "a");
    const sizeRes = await uploadFile(baseUrl, "/api/admin/students/import/preview", {
      token: adminToken,
      filename: "big.csv",
      buffer: bigBuf,
      mimeType: "text/csv",
    });
    assert.equal(sizeRes.status, 413);
    assert.equal(sizeRes.data?.error?.code, "FILE_TOO_LARGE");

    const lines = [HEADER];
    for (let i = 1; i <= 5001; i += 1) {
      const cap = `IMPX${String(i).padStart(6, "0")}`;
      lines.push(`Row ${i},${cap},B.Tech,${deptA.name},${catA.name},Round 1,9876543210,r${i}@example.com`);
    }
    const rowLimitRes = await uploadFile(baseUrl, "/api/admin/students/import/preview", {
      token: adminToken,
      filename: "5001.csv",
      buffer: Buffer.from(lines.join("\n")),
      mimeType: "text/csv",
    });
    assert.equal(rowLimitRes.status, 400);
    assert.equal(rowLimitRes.data?.error?.code, "TOO_MANY_ROWS");
    return "413 >5MB, 400 >5000 rows";
  });

  await runTest("7. 5,000-row all-or-nothing import & batch update inside ONE transaction", async () => {
    const lines = [HEADER];
    for (let i = 1; i <= 5000; i += 1) {
      const cap = `IMP5K${String(i).padStart(5, "0")}`;
      lines.push(`Bulk Student ${i},${cap},B.Tech,${deptA.name},${catA.name},Round 1,9876543210,bulk${i}@example.com`);
    }
    const t0 = Date.now();
    const res1 = await uploadFile(baseUrl, "/api/admin/students/import", {
      token: adminToken,
      filename: "5000-insert.csv",
      buffer: Buffer.from(lines.join("\n")),
      mimeType: "text/csv",
    });
    const insertMs = Date.now() - t0;
    assert.equal(res1.status, 200);
    assert.equal(res1.data.summary.newCount, 5000);

    // Also test updating all 5,000 rows in ONE transaction
    const linesUpdate = [HEADER];
    for (let i = 1; i <= 5000; i += 1) {
      const cap = `IMP5K${String(i).padStart(5, "0")}`;
      linesUpdate.push(
        `Bulk Updated ${i},${cap},B.Tech,${deptB.name},${catB.name},Round 2,9876543211,bulk${i}@example.com`,
      );
    }
    const t1 = Date.now();
    const res2 = await uploadFile(baseUrl, "/api/admin/students/import", {
      token: adminToken,
      filename: "5000-update.csv",
      buffer: Buffer.from(linesUpdate.join("\n")),
      mimeType: "text/csv",
    });
    const updateMs = Date.now() - t1;
    assert.equal(res2.status, 200);
    assert.equal(res2.data.summary.updatedCount, 5000);
    return `5,000 inserts in ${insertMs}ms, 5,000 updates in ${updateMs}ms`;
  });

  await runTest("8. Merit-list .xlsx headers, ...Engineering mapping, SEBC, empty Course rule & optional field preservation", async () => {
    const deptCountBefore = await prisma.department.count();
    const xlsxMerit = buildMinimalXlsx([
      [
        "SrNo",
        "MeritNo",
        "Merit %",
        "Application ID",
        "Name of the Candidate",
        "Gender",
        "Technical",
        "Category",
        "SeatType",
        "Dept Code",
        "Department",
        "Admission Round",
        "Mobile Number",
        "Email ID",
      ],
      [
        1,
        12345,
        87.65,
        "IMP000401",
        "Merit Student One",
        "F",
        "N",
        "SEBC",
        "^ NLSEBCH",
        "522624610",
        "Information Technology Engineering",
        "CAP Round 1",
        9876500401,
        "merit401@example.com",
      ],
    ]);

    const resMerit = await uploadFile(baseUrl, "/api/admin/students/import", {
      token: adminToken,
      filename: "merit-list.xlsx",
      buffer: xlsxMerit,
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    assert.equal(resMerit.status, 200);
    assert.equal(resMerit.data.summary.newCount, 1);

    const deptCountAfter = await prisma.department.count();
    assert.equal(deptCountAfter, deptCountBefore, "Must never create new departments");

    const savedMerit = await prisma.admittedStudent.findUnique({
      where: { capNumber: "IMP000401" },
      include: { department: true, category: true },
    });
    assert.equal(savedMerit?.department?.name, "Information Technology");
    assert.equal(savedMerit?.category?.name, "SEBC");
    assert.equal(savedMerit?.admissionCategory, "^ NLSEBCH");
    assert.equal(savedMerit?.meritNo, 12345);
    assert.equal(Number(savedMerit?.meritPercent), 87.65);
    assert.equal(savedMerit?.gender, "F");
    assert.equal(savedMerit?.technical, "N");
    assert.equal(savedMerit?.deptCode, "522624610");

    // Re-import using 8-column CSV without optional columns -> must preserve optional fields
    const reimportCsv = Buffer.from(
      [
        HEADER,
        `Merit Student Renamed,IMP000401,B.Tech,${deptA.name},${catA.name},CAP Round 2,9876500401,merit401@example.com`,
      ].join("\n"),
    );
    const resReimport = await uploadFile(baseUrl, "/api/admin/students/import", {
      token: adminToken,
      filename: "reimport-8col.csv",
      buffer: reimportCsv,
      mimeType: "text/csv",
    });
    assert.equal(resReimport.status, 200);
    assert.equal(resReimport.data.summary.updatedCount, 1);

    const afterReimport = await prisma.admittedStudent.findUnique({
      where: { capNumber: "IMP000401" },
    });
    assert.equal(afterReimport?.name, "Merit Student Renamed");
    assert.equal(afterReimport?.course, "B.Tech");
    assert.equal(afterReimport?.admissionCategory, "^ NLSEBCH");
    assert.equal(afterReimport?.meritNo, 12345);
    assert.equal(Number(afterReimport?.meritPercent), 87.65);
    assert.equal(afterReimport?.gender, "F");

    // 8-column layout still requires Course
    const emptyCourse8Col = Buffer.from(
      [
        HEADER,
        `Empty Course 8Col,IMP000402,,${deptA.name},${catA.name},CAP Round 1,9876500402,merit402@example.com`,
      ].join("\n"),
    );
    const bad8Col = await uploadFile(baseUrl, "/api/admin/students/import/preview", {
      token: adminToken,
      filename: "missing-course-8col.csv",
      buffer: emptyCourse8Col,
      mimeType: "text/csv",
    });
    assert.equal(bad8Col.status, 200);
    assert.equal(bad8Col.data.canConfirm, false);
    assert.ok(bad8Col.data.errors.some((e) => e.field === "Course"));

    return "merit xlsx, ...Engineering map, SEBC, optional preservation & 8-col Course guard verified";
  });
} finally {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }

  // Cleanup only test rows created by this script (delete journeys & audit logs before parents)
  const testStudents = await prisma.admittedStudent.findMany({
    where: { capNumber: { startsWith: testCapPrefix } },
    select: { id: true },
  });
  const testStudentIds = testStudents.map((s) => s.id);
  if (testStudentIds.length > 0) {
    await prisma.journey.deleteMany({
      where: { admittedStudentId: { in: testStudentIds } },
    });
    await prisma.admittedStudent.deleteMany({
      where: { id: { in: testStudentIds } },
    });
  }
  if (inactiveCategoryId) {
    await prisma.admissionCategory.deleteMany({
      where: { id: inactiveCategoryId },
    });
  }
  await prisma.adminAuditLog.deleteMany({
    where: { id: { gt: maxAuditIdBefore } },
  });

  await prisma.$disconnect();
}

const passedCount = results.filter((r) => r.passed).length;
console.log(`\nSummary: ${passedCount}/${results.length} passed`);
if (passedCount !== results.length) {
  process.exit(1);
}
