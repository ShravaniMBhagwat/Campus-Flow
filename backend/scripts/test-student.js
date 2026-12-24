import jwt from "jsonwebtoken";
import app from "../src/app.js";
import { env } from "../src/config/env.js";
import { STUDENT_TOKEN_AUDIENCE } from "../src/lib/jwt.js";
import { prisma } from "../src/lib/prisma.js";

const results = [];

function record(name, passed, detail = "") {
  results.push({ name, passed, detail });
  const tag = passed ? "PASS" : "FAIL";
  console.log(`[${tag}] ${name}${detail ? ` — ${detail}` : ""}`);
}

async function request(baseUrl, path, { method = "GET", token, body } = {}) {
  const headers = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => null);
  return { status: res.status, headers: res.headers, data };
}

function getLast4(mobile) {
  return String(mobile || "").replace(/\D/g, "").slice(-4);
}

function getWrongLast4(last4) {
  return last4 === "0000" ? "9999" : "0000";
}

async function main() {
  if (env.NODE_ENV !== "development") {
    throw new Error("NODE_ENV must be 'development' to run test-student.js.");
  }

  const seedPassword = process.env.SEED_PASSWORD;
  if (!seedPassword) {
    throw new Error("SEED_PASSWORD is required in backend/.env for token-confusion tests.");
  }

  // Pick last 6 dummy TEST students; never log their mobile numbers.
  const testStudents = await prisma.admittedStudent.findMany({
    where: { capNumber: { startsWith: "TEST" } },
    orderBy: { capNumber: "desc" },
    take: 6,
    select: {
      id: true,
      capNumber: true,
      mobile: true,
      departmentId: true,
      department: { select: { name: true } },
    },
  });

  if (testStudents.length < 6) {
    throw new Error("Expected at least 6 seeded TEST* students.");
  }

  const testStudentIds = testStudents.map((s) => s.id);
  const existingJourneys = await prisma.journey.findMany({
    where: { admittedStudentId: { in: testStudentIds } },
    select: { id: true, admittedStudentId: true },
  });
  const preExistingStudentIds = new Set(
    existingJourneys.map((j) => j.admittedStudentId),
  );

  // Use students without pre-existing journeys where possible, resetting any test artifacts cleanly.
  const cleanStudents = testStudents.filter(
    (s) => !preExistingStudentIds.has(s.id),
  );
  if (cleanStudents.length < 5) {
    throw new Error("Expected at least 5 clean TEST students without existing journeys.");
  }

  const [sCreate, sRace, sWrongLock, sNorm, sExpire] = cleanStudents;
  const createdJourneyStudentIds = new Set();

  const server = await new Promise((resolve) => {
    const srv = app.listen(0, "127.0.0.1", () => resolve(srv));
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Valid entry creates a journey
    const last4Create = getLast4(sCreate.mobile);
    const firstEnter = await request(baseUrl, "/api/student/enter", {
      method: "POST",
      body: { capNumber: sCreate.capNumber, mobileLast4: last4Create },
    });
    if (firstEnter.status === 200) {
      createdJourneyStudentIds.add(sCreate.id);
    }

    const studentToken = firstEnter.data?.token;
    const journeyRes = await request(baseUrl, "/api/student/journey", {
      token: studentToken,
    });
    const stages = journeyRes.data?.stages || [];
    const stage1Ok = stages[0]?.order === 1 && stages[0]?.status === "PENDING";
    const othersLocked =
      stages.length === 10 &&
      stages.slice(1).every((st, idx) => st.order === idx + 2 && st.status === "LOCKED");

    record(
      "Valid entry creates journey (1 PENDING, 2-10 LOCKED, CF-YYYY-NNNN)",
      firstEnter.status === 200 &&
        Boolean(studentToken) &&
        firstEnter.data?.isNewJourney === true &&
        /^CF-\d{4}-\d{4,}$/.test(firstEnter.data?.trackingId || "") &&
        journeyRes.status === 200 &&
        stage1Ok &&
        othersLocked,
      `status=${firstEnter.status}, trackingId=${firstEnter.data?.trackingId}`,
    );

    // 2. Entering again returns same Tracking ID and single journey row
    const secondEnter = await request(baseUrl, "/api/student/enter", {
      method: "POST",
      body: { capNumber: sCreate.capNumber, mobileLast4: last4Create },
    });
    const rowCountCreate = await prisma.journey.count({
      where: { admittedStudentId: sCreate.id },
    });
    record(
      "Re-entering returns same Tracking ID and keeps 1 journey row",
      secondEnter.status === 200 &&
        secondEnter.data?.isNewJourney === false &&
        secondEnter.data?.trackingId === firstEnter.data?.trackingId &&
        rowCountCreate === 1,
      `isNew=${secondEnter.data?.isNewJourney}, count=${rowCountCreate}`,
    );

    // 3. 5 simultaneous first-time entries create exactly 1 journey
    const last4Race = getLast4(sRace.mobile);
    const raceResponses = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(baseUrl, "/api/student/enter", {
          method: "POST",
          body: { capNumber: sRace.capNumber, mobileLast4: last4Race },
        }),
      ),
    );
    createdJourneyStudentIds.add(sRace.id);
    const raceCount = await prisma.journey.count({
      where: { admittedStudentId: sRace.id },
    });
    const raceTrackingIds = new Set(raceResponses.map((r) => r.data?.trackingId));
    const newCount = raceResponses.filter((r) => r.data?.isNewJourney === true).length;
    record(
      "5 simultaneous first-time entries create exactly 1 journey",
      raceResponses.every((r) => r.status === 200) &&
        raceCount === 1 &&
        raceTrackingIds.size === 1 &&
        newCount === 1,
      `rows=${raceCount}, isNewTrue=${newCount}`,
    );

    // 4 & 5. Wrong digits -> 401 and Unknown CAP -> identical 401 body
    const wrongLast4 = getWrongLast4(getLast4(sWrongLock.mobile));
    const wrongDigitsRes = await request(baseUrl, "/api/student/enter", {
      method: "POST",
      body: { capNumber: sWrongLock.capNumber, mobileLast4: wrongLast4 },
    });
    const unknownCapRes = await request(baseUrl, "/api/student/enter", {
      method: "POST",
      body: { capNumber: "UNKNOWN999999", mobileLast4: "1234" },
    });
    record(
      "Wrong digits -> 401",
      wrongDigitsRes.status === 401 &&
        wrongDigitsRes.data?.error?.code === "VERIFICATION_FAILED",
      `status=${wrongDigitsRes.status}`,
    );
    record(
      "Unknown CAP -> identical 401 body",
      unknownCapRes.status === 401 &&
        JSON.stringify(unknownCapRes.data) === JSON.stringify(wrongDigitsRes.data),
      `status=${unknownCapRes.status}, identical=${JSON.stringify(unknownCapRes.data) === JSON.stringify(wrongDigitsRes.data)}`,
    );

    // 6. Invalid inputs -> 400
    const badInputs = await Promise.all([
      request(baseUrl, "/api/student/enter", {
        method: "POST",
        body: { capNumber: "AB12", mobileLast4: "1234" },
      }),
      request(baseUrl, "/api/student/enter", {
        method: "POST",
        body: { capNumber: "TEST000001", mobileLast4: "123" },
      }),
      request(baseUrl, "/api/student/enter", {
        method: "POST",
        body: { capNumber: "TEST000001", mobileLast4: "12ab" },
      }),
      request(baseUrl, "/api/student/enter", {
        method: "POST",
        body: { capNumber: "TEST-0001!", mobileLast4: "1234" },
      }),
    ]);
    record(
      "Invalid inputs -> 400 (short CAP, 3 digits, letters, symbols)",
      badInputs.every((r) => r.status === 400 && r.data?.error?.code === "VALIDATION_ERROR"),
      `statuses=${badInputs.map((r) => r.status).join(",")}`,
    );

    // 7. Lowercase CAP with inner/outer spaces is normalized
    const spacedLowerCap = `  ${sNorm.capNumber.slice(0, 4).toLowerCase()}  ${sNorm.capNumber.slice(4).toLowerCase()} `;
    const normRes = await request(baseUrl, "/api/student/enter", {
      method: "POST",
      body: { capNumber: spacedLowerCap, mobileLast4: getLast4(sNorm.mobile) },
    });
    if (normRes.status === 200) {
      createdJourneyStudentIds.add(sNorm.id);
    }
    record(
      "Lowercase CAP with spaces is normalized",
      normRes.status === 200 && Boolean(normRes.data?.trackingId),
      `status=${normRes.status}`,
    );

    // 8 & 9. 5 wrong attempts lock (429), correct digits still refused during lock
    // Reset counter first so exact 5-attempt threshold is tested cleanly.
    await prisma.admittedStudent.update({
      where: { id: sWrongLock.id },
      data: { failedVerifyCount: 0, lockedUntil: null },
    });
    for (let i = 0; i < 5; i += 1) {
      await request(baseUrl, "/api/student/enter", {
        method: "POST",
        body: { capNumber: sWrongLock.capNumber, mobileLast4: wrongLast4 },
      });
    }
    const lockedWrongRes = await request(baseUrl, "/api/student/enter", {
      method: "POST",
      body: { capNumber: sWrongLock.capNumber, mobileLast4: wrongLast4 },
    });
    const lockedCorrectRes = await request(baseUrl, "/api/student/enter", {
      method: "POST",
      body: {
        capNumber: sWrongLock.capNumber,
        mobileLast4: getLast4(sWrongLock.mobile),
      },
    });
    record(
      "5 wrong attempts lock account (429 LOCKED)",
      lockedWrongRes.status === 429 &&
        lockedWrongRes.data?.error?.code === "LOCKED" &&
        Number.isInteger(lockedWrongRes.data?.error?.minutesRemaining),
      `status=${lockedWrongRes.status}, mins=${lockedWrongRes.data?.error?.minutesRemaining}`,
    );
    record(
      "Correct digits during lock are still refused (429 LOCKED)",
      lockedCorrectRes.status === 429 &&
        lockedCorrectRes.data?.error?.code === "LOCKED",
      `status=${lockedCorrectRes.status}`,
    );

    // 10. Expired lock allows correct entry and resets counter
    await prisma.admittedStudent.update({
      where: { id: sExpire.id },
      data: {
        failedVerifyCount: 4,
        lockedUntil: new Date(Date.now() - 60 * 1000),
      },
    });
    const afterExpiryRes = await request(baseUrl, "/api/student/enter", {
      method: "POST",
      body: { capNumber: sExpire.capNumber, mobileLast4: getLast4(sExpire.mobile) },
    });
    if (afterExpiryRes.status === 200) {
      createdJourneyStudentIds.add(sExpire.id);
    }
    const afterExpiryRow = await prisma.admittedStudent.findUnique({
      where: { id: sExpire.id },
      select: { failedVerifyCount: true, lockedUntil: true },
    });
    record(
      "Expired lock allows valid entry and resets counter",
      afterExpiryRes.status === 200 &&
        afterExpiryRow.failedVerifyCount === 0 &&
        afterExpiryRow.lockedUntil === null,
      `status=${afterExpiryRes.status}, count=${afterExpiryRow.failedVerifyCount}`,
    );

    // 11-13. No token, tampered token, expired token on GET /api/student/journey -> 401
    const noTokenRes = await request(baseUrl, "/api/student/journey");
    const lastChar = studentToken.slice(-1) === "a" ? "b" : "a";
    const tamperedStudentToken = `${studentToken.slice(0, -1)}${lastChar}`;
    const tamperedRes = await request(baseUrl, "/api/student/journey", {
      token: tamperedStudentToken,
    });
    const expiredStudentToken = jwt.sign(
      { sub: "1", role: "STUDENT" },
      env.JWT_SECRET,
      { algorithm: "HS256", audience: STUDENT_TOKEN_AUDIENCE, expiresIn: -10 },
    );
    const expiredRes = await request(baseUrl, "/api/student/journey", {
      token: expiredStudentToken,
    });
    record(
      "Journey without token -> 401",
      noTokenRes.status === 401,
      `status=${noTokenRes.status}`,
    );
    record(
      "Tampered student token -> 401",
      tamperedRes.status === 401 && tamperedRes.data?.error?.code === "INVALID_TOKEN",
      `status=${tamperedRes.status}`,
    );
    record(
      "Expired student token -> 401",
      expiredRes.status === 401 && expiredRes.data?.error?.code === "TOKEN_EXPIRED",
      `status=${expiredRes.status}`,
    );

    // 14 & 15. Token confusion checks in both directions -> 401
    const staffLogin = await request(baseUrl, "/api/auth/login", {
      method: "POST",
      body: { email: "staff1@example.com", password: seedPassword },
    });
    const staffToken = staffLogin.data?.token;
    const staffOnStudent = await request(baseUrl, "/api/student/journey", {
      token: staffToken,
    });
    const studentOnMe = await request(baseUrl, "/api/auth/me", {
      token: studentToken,
    });
    const studentOnStage = await request(baseUrl, "/api/staff/stages/1/students", {
      token: studentToken,
    });
    record(
      "Staff token rejected on student endpoint -> 401",
      staffOnStudent.status === 401,
      `status=${staffOnStudent.status}`,
    );
    record(
      "Student token rejected on /api/auth/me & staff stage route -> 401",
      studentOnMe.status === 401 && studentOnStage.status === 401,
      `me=${studentOnMe.status}, stage=${studentOnStage.status}`,
    );

    // 16. Journey response PII omission, Cache-Control: no-store, Stage 3 location
    const rawJson = JSON.stringify(journeyRes.data);
    const hasForbiddenKey = ["mobile", "email", "capNumber", "passwordHash"].some(
      (key) => key in (journeyRes.data || {}) || key in (journeyRes.data?.student || {}),
    );
    const capLeaked = rawJson.includes(sCreate.capNumber);
    const mobileLeaked = rawJson.includes(sCreate.mobile);
    const leaksCapOrMobile = capLeaked || mobileLeaked;
    const expectedStage3Loc = await prisma.stageLocation.findFirst({
      where: {
        departmentId: sCreate.departmentId,
        stage: { order: 3 },
      },
      select: { text: true },
    });
    const stage3 = (journeyRes.data?.stages || []).find((st) => st.order === 3);
    const cacheControl = journeyRes.headers.get("cache-control") || "";
    const piiOk =
      !hasForbiddenKey &&
      !leaksCapOrMobile &&
      cacheControl.toLowerCase().includes("no-store") &&
      stage3?.location === expectedStage3Loc?.text &&
      journeyRes.data?.currentStageOrder === 1 &&
      Boolean(journeyRes.data?.coordinatorPhone) &&
      Boolean(journeyRes.data?.serverTime);
    record(
      "Journey omits PII, includes no-store header, resolves Stage 3 location",
      piiOk,
      `hasKey=${hasForbiddenKey}, capLeak=${capLeaked}, mobileLeak=${mobileLeaked}, stage3Match=${stage3?.location === expectedStage3Loc?.text}, cur=${journeyRes.data?.currentStageOrder}, phone=${Boolean(journeyRes.data?.coordinatorPhone)}`,
    );

    // 17. Rate limiter triggers 429 RATE_LIMITED after repeated failed attempts (run LAST)
    let rateLimited = false;
    let statusSeen = null;
    for (let i = 0; i < env.STUDENT_RATE_LIMIT_MAX + 5; i += 1) {
      const attempt = await request(baseUrl, "/api/student/enter", {
        method: "POST",
        body: { capNumber: "UNKNOWN999999", mobileLast4: "1234" },
      });
      statusSeen = attempt.status;
      if (attempt.status === 429 && attempt.data?.error?.code === "RATE_LIMITED") {
        rateLimited = true;
        break;
      }
    }
    record(
      "Student enter rate limiter triggers 429 RATE_LIMITED after max failures",
      rateLimited,
      `lastStatus=${statusSeen}`,
    );
  } finally {
    await Promise.all([
      createdJourneyStudentIds.size > 0
        ? prisma.journey.deleteMany({
            where: { admittedStudentId: { in: [...createdJourneyStudentIds] } },
          })
        : Promise.resolve(),
      prisma.admittedStudent.updateMany({
        where: { id: { in: testStudentIds } },
        data: { failedVerifyCount: 0, lockedUntil: null },
      }),
    ]);

    await new Promise((resolve) => server.close(resolve));
    await prisma.$disconnect();
  }

  const passedCount = results.filter((r) => r.passed).length;
  console.log(`\nSummary: ${passedCount}/${results.length} passed`);
  if (passedCount !== results.length) {
    process.exitCode = 1;
  }
}

main().catch(async (err) => {
  console.error("Test suite crashed:", err);
  await prisma.$disconnect();
  process.exit(1);
});
