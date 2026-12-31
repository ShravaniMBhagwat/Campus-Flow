import app from "../src/app.js";
import { env } from "../src/config/env.js";
import { prisma } from "../src/lib/prisma.js";

const results = [];

function record(name, passed, detail = "") {
  results.push({ name, passed, detail });
  console.log(`[${passed ? "PASS" : "FAIL"}] ${name}${detail ? ` — ${detail}` : ""}`);
}

async function request(baseUrl, path, { method = "GET", token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => null);
  return { status: response.status, headers: response.headers, data };
}

function last4(value) {
  return String(value || "").replace(/\D/g, "").slice(-4);
}

function istDate(value) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(value));
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function sameJson(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

async function login(baseUrl, email, password) {
  const result = await request(baseUrl, "/api/auth/login", {
    method: "POST",
    body: { email, password },
  });
  if (result.status !== 200 || !result.data?.token) {
    throw new Error(`Could not log in ${email}: status ${result.status}`);
  }
  return result.data.token;
}

async function main() {
  let server;
  let baseUrl;
  let testStudents = [];
  let originalStudentState = [];
  const createdStudentIds = new Set();
  const createdTrackingIds = new Set();
  const createdStaffUserIds = [];

  try {
    if (env.NODE_ENV !== "development") {
      throw new Error("NODE_ENV must be 'development' to run test-admin.js.");
    }
    const seedPassword = process.env.SEED_PASSWORD;
    if (!seedPassword) {
      throw new Error("SEED_PASSWORD is required in backend/.env to run test-admin.js.");
    }

    testStudents = await prisma.admittedStudent.findMany({
      where: { capNumber: { startsWith: "TEST" }, journey: null },
      orderBy: { capNumber: "asc" },
      take: 3,
      select: {
        id: true,
        capNumber: true,
        name: true,
        mobile: true,
        failedVerifyCount: true,
        lockedUntil: true,
        department: { select: { name: true } },
      },
    });
    if (testStudents.length < 3) {
      throw new Error("Expected at least 3 clean TEST* students without journeys.");
    }
    originalStudentState = testStudents.map(({ id, failedVerifyCount, lockedUntil }) => ({
      id,
      failedVerifyCount,
      lockedUntil,
    }));

    server = await new Promise((resolve) => {
      const instance = app.listen(0, "127.0.0.1", () => resolve(instance));
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    const adminToken = await login(baseUrl, "admin@example.com", seedPassword);
    const staffTokens = {};
    const stagesByOrder = {};
    for (let order = 1; order <= 10; order += 1) {
      staffTokens[order] = await login(
        baseUrl,
        `staff${order}@example.com`,
        seedPassword,
      );
      const stageResponse = await request(baseUrl, "/api/staff/stages", {
        token: staffTokens[order],
      });
      if (stageResponse.status !== 200 || !stageResponse.data?.stages?.[0]) {
        throw new Error(`Could not load stage assignment ${order}.`);
      }
      stagesByOrder[stageResponse.data.stages[0].order] =
        stageResponse.data.stages[0];
    }

    const studentEntries = [];
    for (const student of testStudents) {
      const entry = await request(baseUrl, "/api/student/enter", {
        method: "POST",
        body: { capNumber: student.capNumber, mobileLast4: last4(student.mobile) },
      });
      if (entry.status !== 200 || !entry.data?.token || !entry.data?.trackingId) {
        throw new Error(`Could not create student journey for ${student.capNumber}.`);
      }
      if (entry.data.isNewJourney) {
        createdStudentIds.add(student.id);
        createdTrackingIds.add(entry.data.trackingId);
      }
      studentEntries.push({ ...entry.data, token: entry.data.token });
    }
    const [activeJourney, completedJourney, waitingJourney] = studentEntries;

    for (const order of [1, 2, 3]) {
      const completed = await request(
        baseUrl,
        `/api/staff/journeys/${activeJourney.trackingId}/stages/${stagesByOrder[order].id}/complete`,
        { method: "POST", token: staffTokens[order], body: {} },
      );
      if (completed.status !== 200) {
        throw new Error(`Could not complete active journey stage ${order}.`);
      }
    }
    const correction = await request(
      baseUrl,
      `/api/staff/journeys/${activeJourney.trackingId}/stages/${stagesByOrder[1].id}/correct`,
      {
        method: "POST",
        token: staffTokens[1],
        body: { reason: "Test correction event for admin reporting." },
      },
    );
    if (correction.status !== 200 || !correction.data?.correctionEventId) {
      throw new Error("Could not create the correction event through the staff API.");
    }
    const resetRowsForEvent = await prisma.activityLog.count({
      where: { correctionEventId: correction.data.correctionEventId },
    });
    record(
      "One multi-stage correction is represented by one correction event",
      resetRowsForEvent > 1,
      `resetRows=${resetRowsForEvent}`,
    );

    const feeCatListRes = await request(baseUrl, "/api/staff/fee-categories", {
      token: staffTokens[7],
    });
    const selectedFeeCat = feeCatListRes.data?.feeCategories?.[0];
    if (!selectedFeeCat) {
      throw new Error("Expected at least one seeded FeeCategory for Stage 7 test.");
    }

    for (let order = 1; order <= 10; order += 1) {
      if (order === 7) {
        const feeRes = await request(
          baseUrl,
          `/api/staff/journeys/${completedJourney.trackingId}/fee-category`,
          {
            method: "PATCH",
            token: staffTokens[7],
            body: { feeCategoryId: selectedFeeCat.id },
          },
        );
        if (feeRes.status !== 200) {
          throw new Error(`Could not set Fee Category before Stage 7: ${feeRes.status}`);
        }
      }
      const completed = await request(
        baseUrl,
        `/api/staff/journeys/${completedJourney.trackingId}/stages/${stagesByOrder[order].id}/complete`,
        {
          method: "POST",
          token: staffTokens[order],
          body: order === 8 ? { referenceNumber: "ADMIN-TEST-2026" } : {},
        },
      );
      if (completed.status !== 200) {
        throw new Error(`Could not complete completed journey stage ${order}.`);
      }
    }

    const adminRoutes = [
      "/api/admin/overview",
      "/api/admin/students?page=1&pageSize=10",
      `/api/admin/journeys/${encodeURIComponent(activeJourney.trackingId)}`,
      "/api/admin/activity?page=1&pageSize=10",
      "/api/admin/staff-report",
      "/api/admin/categories",
      "/api/admin/departments",
    ];
    let studentToken = studentEntries[0].token;
    let authPassed = true;
    let authDetails = [];
    for (const path of adminRoutes) {
      const [adminResponse, staffResponse, studentResponse, anonymousResponse] =
        await Promise.all([
          request(baseUrl, path, { token: adminToken }),
          request(baseUrl, path, { token: staffTokens[1] }),
          request(baseUrl, path, { token: studentToken }),
          request(baseUrl, path),
        ]);
      const valid =
        adminResponse.status === 200 &&
        staffResponse.status === 403 &&
        studentResponse.status === 401 &&
        anonymousResponse.status === 401 &&
        (adminResponse.headers.get("cache-control") || "").includes("no-store");
      authPassed = authPassed && valid;
      if (!valid) {
        authDetails.push(
          `${path}: ${adminResponse.status}/${staffResponse.status}/${studentResponse.status}/${anonymousResponse.status}`,
        );
      }
      if (adminResponse.status === 200 && JSON.stringify(adminResponse.data).includes("passwordHash")) {
        authPassed = false;
        authDetails.push(`${path}: returned passwordHash`);
      }
    }
    record(
      "Admin authorization, no-store, and passwordHash exclusion on every route",
      authPassed,
      authDetails.join("; ") || `${adminRoutes.length} routes`,
    );

    const overviewResponse = await request(baseUrl, "/api/admin/overview", {
      token: adminToken,
    });
    const overview = overviewResponse.data;
    const [directRegistered, directJourneyGroups, directStageGroups, directDepartments, directCorrections] =
      await Promise.all([
        prisma.admittedStudent.count(),
        prisma.journey.groupBy({ by: ["status"], _count: { _all: true } }),
        prisma.journeyStage.groupBy({
          by: ["stageId", "status"],
          _count: { _all: true },
        }),
        prisma.$queryRaw`
          SELECT
            d."id" AS "departmentId",
            d."name" AS "name",
            COUNT(s."id")::int AS "registered",
            COUNT(j."id")::int AS "started",
            COUNT(j."id") FILTER (WHERE j."status" = 'IN_PROGRESS')::int AS "inProgress",
            COUNT(j."id") FILTER (WHERE j."status" = 'COMPLETED')::int AS "completed"
          FROM "Department" d
          LEFT JOIN "AdmittedStudent" s ON s."departmentId" = d."id"
          LEFT JOIN "Journey" j ON j."admittedStudentId" = s."id"
          WHERE d."isActive" = true
          GROUP BY d."id", d."name"
          ORDER BY d."name" ASC, d."id" ASC
        `,
        prisma.$queryRaw`
          SELECT COUNT(DISTINCT "correctionEventId")::int AS "count"
          FROM "ActivityLog"
          WHERE "action" = 'STAGE_RESET' AND "correctionEventId" IS NOT NULL
        `,
      ]);
    const expectedInProgress =
      directJourneyGroups.find((group) => group.status === "IN_PROGRESS")?._count._all || 0;
    const expectedCompleted =
      directJourneyGroups.find((group) => group.status === "COMPLETED")?._count._all || 0;
    const expectedStages = await prisma.stage.findMany({
      orderBy: { order: "asc" },
      select: { id: true, order: true, name: true },
    });
    const expectedStageCounts = expectedStages.map((stage) => {
      const waiting = directStageGroups.find(
        (group) => group.stageId === stage.id && group.status === "PENDING",
      );
      const completed = directStageGroups.find(
        (group) => group.stageId === stage.id && group.status === "COMPLETED",
      );
      return {
        order: stage.order,
        name: stage.name,
        waiting: waiting?._count._all || 0,
        completed: completed?._count._all || 0,
      };
    });
    const overviewMatchesDb =
      overviewResponse.status === 200 &&
      overview.registeredStudents === directRegistered &&
      overview.journeysStarted === expectedInProgress + expectedCompleted &&
      overview.inProgress === expectedInProgress &&
      overview.completed === expectedCompleted &&
      overview.notStarted === directRegistered - expectedInProgress - expectedCompleted &&
      overview.correctionsLogged === directCorrections[0].count &&
      sameJson(overview.stageCounts, expectedStageCounts) &&
      sameJson(overview.departmentRows, directDepartments);
    const departmentTotals = overview.departmentRows?.reduce(
      (totals, row) => ({
        registered: totals.registered + row.registered,
        started: totals.started + row.started,
        inProgress: totals.inProgress + row.inProgress,
        completed: totals.completed + row.completed,
      }),
      { registered: 0, started: 0, inProgress: 0, completed: 0 },
    );
    const reconcile =
      overview.registeredStudents === overview.journeysStarted + overview.notStarted &&
      overview.journeysStarted === overview.inProgress + overview.completed &&
      departmentTotals?.registered === overview.registeredStudents &&
      departmentTotals?.started === overview.journeysStarted &&
      departmentTotals?.inProgress === overview.inProgress &&
      departmentTotals?.completed === overview.completed &&
      overview.stageCounts?.every((stage) => {
        const dbPending = directStageGroups.find(
          (group) =>
            expectedStages.find((candidate) => candidate.order === stage.order)?.id === group.stageId &&
            group.status === "PENDING",
        )?._count._all || 0;
        return stage.waiting === dbPending;
      });
    record(
      "Overview aggregates equal direct database values and reconcile",
      overviewMatchesDb && reconcile,
      `registered=${overview?.registeredStudents}, started=${overview?.journeysStarted}, corrections=${overview?.correctionsLogged}`,
    );

    const studentList = await request(
      baseUrl,
      `/api/admin/students?search=${encodeURIComponent(activeJourney.trackingId)}`,
      { token: adminToken },
    );
    const matchedStudent = studentList.data?.rows?.[0];
    const searchByCap = await request(
      baseUrl,
      `/api/admin/students?search=${encodeURIComponent(testStudents[0].capNumber)}`,
      { token: adminToken },
    );
    const searchByName = await request(
      baseUrl,
      `/api/admin/students?search=${encodeURIComponent(testStudents[0].name)}`,
      { token: adminToken },
    );
    const notStartedList = await request(
      baseUrl,
      "/api/admin/students?status=notStarted&pageSize=2",
      { token: adminToken },
    );
    const inProgressList = await request(
      baseUrl,
      "/api/admin/students?status=inProgress&pageSize=50",
      { token: adminToken },
    );
    const completedList = await request(
      baseUrl,
      "/api/admin/students?status=completed&pageSize=50",
      { token: adminToken },
    );
    const selectedDepartment = await prisma.admittedStudent.findUnique({
      where: { id: testStudents[0].id },
      select: {
        departmentId: true,
        categoryId: true,
        department: { select: { name: true } },
        category: { select: { name: true } },
      },
    });
    const departmentFilter = await request(
      baseUrl,
      `/api/admin/students?departmentId=${selectedDepartment.departmentId}`,
      { token: adminToken },
    );
    const categoryFilter =
      selectedDepartment.categoryId === null
        ? null
        : await request(
            baseUrl,
            `/api/admin/students?categoryId=${selectedDepartment.categoryId}`,
            { token: adminToken },
          );
    const stageOrderFilter = await request(
      baseUrl,
      "/api/admin/students?status=inProgress&stageOrder=1",
      { token: adminToken },
    );
    const firstPagePath = "/api/admin/students?sort=trackingId&page=1&pageSize=2";
    const secondPagePath = "/api/admin/students?sort=trackingId&page=2&pageSize=2";
    const [firstPageA, firstPageB, secondPageA, secondPageB] = await Promise.all([
      request(baseUrl, firstPagePath, { token: adminToken }),
      request(baseUrl, firstPagePath, { token: adminToken }),
      request(baseUrl, secondPagePath, { token: adminToken }),
      request(baseUrl, secondPagePath, { token: adminToken }),
    ]);
    const firstIds = firstPageA.data?.rows?.map((row) => row.trackingId) || [];
    const secondIds = secondPageA.data?.rows?.map((row) => row.trackingId) || [];
    const listValid =
      studentList.status === 200 &&
      matchedStudent?.trackingId === activeJourney.trackingId &&
      matchedStudent?.capNumber === testStudents[0].capNumber &&
      matchedStudent?.name === testStudents[0].name &&
      searchByCap.data?.rows?.some((row) => row.trackingId === activeJourney.trackingId) &&
      searchByName.data?.rows?.some((row) => row.trackingId === activeJourney.trackingId) &&
      notStartedList.data?.rows?.every(
        (row) => row.status === "notStarted" && row.trackingId === null,
      ) &&
      inProgressList.data?.rows?.some((row) => row.trackingId === activeJourney.trackingId) &&
      stageOrderFilter.data?.rows?.some(
        (row) =>
          row.trackingId === activeJourney.trackingId &&
          row.currentStageOrder === 1,
      ) &&
      completedList.data?.rows?.some((row) => row.trackingId === completedJourney.trackingId) &&
      departmentFilter.data?.rows?.every(
        (row) => row.departmentName === selectedDepartment.department.name,
      ) &&
      (!categoryFilter ||
        categoryFilter.data?.rows?.every(
          (row) => row.categoryName === selectedDepartment.category?.name,
        )) &&
      firstIds.length === 2 &&
      secondIds.length === 2 &&
      firstIds.every((id) => !secondIds.includes(id)) &&
      sameJson(firstIds, firstPageB.data?.rows?.map((row) => row.trackingId)) &&
      sameJson(secondIds, secondPageB.data?.rows?.map((row) => row.trackingId)) &&
      !JSON.stringify(studentList.data?.rows || []).match(/"(mobile|email)"/i);
    record(
      "Student search, filters, Application ID visibility, PII exclusion, and stable pagination",
      Boolean(listValid),
      `trackingId=${matchedStudent?.trackingId}, pages=${firstIds.length}/${secondIds.length}`,
    );

    const journeyDetail = await request(
      baseUrl,
      `/api/admin/journeys/${encodeURIComponent(activeJourney.trackingId)}`,
      { token: adminToken },
    );
    const directHistory = await prisma.activityLog.findMany({
      where: { journey: { trackingId: activeJourney.trackingId } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: {
        createdAt: true,
        action: true,
        previousValue: true,
        newValue: true,
        reason: true,
        referenceNumber: true,
        correctionEventId: true,
        stage: { select: { order: true } },
        performedBy: { select: { name: true } },
      },
    });
    const detailsMatchHistory =
      journeyDetail.status === 200 &&
      journeyDetail.data?.trackingId === activeJourney.trackingId &&
      journeyDetail.data?.mobile === testStudents[0].mobile &&
      journeyDetail.data?.stages?.length === 10 &&
      sameJson(
        journeyDetail.data.history.map((log) => ({
          time: log.time,
          staffName: log.staffName,
          action: log.action,
          stageOrder: log.stageOrder,
          trackingId: log.trackingId,
          previousValue: log.previousValue,
          newValue: log.newValue,
          reason: log.reason,
          referenceNumber: log.referenceNumber,
          correctionEventId: log.correctionEventId,
        })),
        directHistory.map((log) => ({
          time: log.createdAt,
          staffName: log.performedBy.name,
          action: log.action,
          stageOrder: log.stage?.order ?? null,
          trackingId: activeJourney.trackingId,
          previousValue: log.previousValue,
          newValue: log.newValue,
          reason: log.reason,
          referenceNumber: log.referenceNumber,
          correctionEventId: log.correctionEventId,
        })),
      ) &&
      !JSON.stringify(journeyDetail.data).includes("passwordHash");
    record(
      "Journey detail has 10 stages and exact newest-first activity history",
      detailsMatchHistory,
      `stages=${journeyDetail.data?.stages?.length}, history=${journeyDetail.data?.history?.length}`,
    );

    const correctionDate = istDate(directHistory[0].createdAt);
    const staff1 = await prisma.user.findUnique({
      where: { email: "staff1@example.com" },
      select: { id: true },
    });
    const staff1Id = staff1?.id;
    const [
      completedOnly,
      byStaff,
      byDate,
      correctionsOnly,
      invalidDate,
      invalidAction,
      invalidPage,
      oversizedPage,
      incompatibleCorrectionAction,
    ] = await Promise.all([
      request(baseUrl, "/api/admin/activity?action=STAGE_COMPLETED", { token: adminToken }),
      request(
        baseUrl,
        `/api/admin/activity?staffId=${staff1Id}&stageOrder=1`,
        { token: adminToken },
      ),
      request(
        baseUrl,
        `/api/admin/activity?from=${correctionDate}&to=${correctionDate}`,
        { token: adminToken },
      ),
      request(baseUrl, "/api/admin/activity?correctionsOnly=true", { token: adminToken }),
      request(baseUrl, "/api/admin/activity?from=2026-02-30", { token: adminToken }),
      request(baseUrl, "/api/admin/activity?action=NO_SUCH_ACTION", { token: adminToken }),
      request(baseUrl, "/api/admin/activity?page=abc", { token: adminToken }),
      request(baseUrl, "/api/admin/activity?pageSize=101", { token: adminToken }),
      request(
        baseUrl,
        "/api/admin/activity?action=CATEGORY_CHANGED&correctionsOnly=true",
        { token: adminToken },
      ),
    ]);
    const activityValid =
      completedOnly.status === 200 &&
      completedOnly.data.rows.every((row) => row.action === "STAGE_COMPLETED") &&
      byStaff.status === 200 &&
      byStaff.data.rows.every(
        (row) => row.staffId === staff1Id && row.stageOrder === 1,
      ) &&
      byDate.status === 200 &&
      byDate.data.rows.some((row) => row.correctionEventId === correction.data.correctionEventId) &&
      correctionsOnly.status === 200 &&
      correctionsOnly.data.rows.length > 0 &&
      correctionsOnly.data.rows.every(
        (row) => row.action === "STAGE_RESET" && row.correctionEventId !== null,
      ) &&
      [invalidDate, invalidAction, invalidPage, oversizedPage, incompatibleCorrectionAction].every(
        (response) =>
          response.status === 400 &&
          response.data?.error?.code === "INVALID_QUERY" &&
          typeof response.data?.error?.message === "string",
      );
    record(
      "Activity action, staff, stage, inclusive IST date, correction, and validation filters",
      activityValid,
      `date=${correctionDate}, correctionRows=${correctionsOnly.data?.total}`,
    );

    const staffReport = await request(baseUrl, "/api/admin/staff-report", {
      token: adminToken,
    });
    const reportDirectCompletions = await prisma.activityLog.groupBy({
      by: ["performedById", "stageId"],
      where: { action: "STAGE_COMPLETED" },
      _count: { _all: true },
    });
    const reportDirectCorrections = await prisma.$queryRaw`
      SELECT
        "performedById" AS "staffId",
        COUNT(DISTINCT "correctionEventId")::int AS "corrections"
      FROM "ActivityLog"
      WHERE "action" = 'STAGE_RESET' AND "correctionEventId" IS NOT NULL
      GROUP BY "performedById"
    `;
    const reportDirectLastActivity = await prisma.activityLog.groupBy({
      by: ["performedById"],
      _max: { createdAt: true },
    });
    const reportAccurate = (staffReport.data?.staff || []).every((person) => {
      const staffCompletionTotal = reportDirectCompletions
        .filter((entry) => entry.performedById === person.staffId)
        .reduce((sum, entry) => sum + entry._count._all, 0);
      const stageCountsAccurate = person.completions.every((completion) => {
        const stage = expectedStages.find((candidate) => candidate.order === completion.stageOrder);
        const direct = reportDirectCompletions.find(
          (entry) => entry.performedById === person.staffId && entry.stageId === stage?.id,
        );
        return completion.count === (direct?._count._all || 0);
      });
      const correctionCount =
        reportDirectCorrections.find((entry) => entry.staffId === person.staffId)?.corrections || 0;
      const lastActivity =
        reportDirectLastActivity.find((entry) => entry.performedById === person.staffId)?._max
          .createdAt ?? null;
      return (
        person.completions.reduce((sum, entry) => sum + entry.count, 0) === staffCompletionTotal &&
        stageCountsAccurate &&
        person.corrections === correctionCount &&
        new Date(person.lastActivityAt || 0).getTime() === new Date(lastActivity || 0).getTime()
      );
    });
    record(
      "Staff report stage completions, distinct corrections, and last activity match database",
      staffReport.status === 200 &&
        staffReport.data?.staff?.length > 0 &&
        reportAccurate,
      `staff=${staffReport.data?.staff?.length}`,
    );

    const categories = await request(baseUrl, "/api/admin/categories", { token: adminToken });
    const departments = await request(baseUrl, "/api/admin/departments", { token: adminToken });
    record(
      "Categories and departments filter lists are ordered read-only lists",
      categories.status === 200 &&
        departments.status === 200 &&
        categories.data?.categories?.every((row) => Object.keys(row).length === 2) &&
        departments.data?.departments?.every((row) => Object.keys(row).length === 2) &&
        sameJson(
          departments.data.departments.map((row) => row.name),
          [...departments.data.departments.map((row) => row.name)].sort((a, b) =>
            a.localeCompare(b),
          ),
        ),
      `categories=${categories.data?.categories?.length}, departments=${departments.data?.departments?.length}`,
    );

    const invalidStudents = await Promise.all([
      request(baseUrl, "/api/admin/students?status=unknown", { token: adminToken }),
      request(baseUrl, "/api/admin/students?page=abc", { token: adminToken }),
      request(baseUrl, "/api/admin/students?pageSize=51", { token: adminToken }),
      request(baseUrl, "/api/admin/students?sort=unknown", { token: adminToken }),
    ]);
    record(
      "Student list rejects invalid enums, non-numeric pages, and page sizes above 50",
      invalidStudents.every(
        (response) =>
          response.status === 400 &&
          response.data?.error?.code === "INVALID_QUERY" &&
          typeof response.data?.error?.message === "string",
      ),
      invalidStudents.map((response) => response.status).join("/"),
    );

    const stage1Rec = expectedStages.find((s) => s.order === 1);
    const suffix = Date.now();
    const sortStaff10 = await prisma.user.create({
      data: {
        name: "QA Sort Staff 10",
        email: `qa.sort.staff10.${suffix}@example.com`,
        passwordHash: "not-used-login-hash",
        role: "STAFF",
        isActive: true,
        staffStages: { create: [{ stageId: stage1Rec.id }] },
      },
    });
    const sortStaff2 = await prisma.user.create({
      data: {
        name: "QA Sort Staff 2",
        email: `qa.sort.staff2.${suffix}@example.com`,
        passwordHash: "not-used-login-hash",
        role: "STAFF",
        isActive: true,
        staffStages: { create: [{ stageId: stage1Rec.id }] },
      },
    });
    createdStaffUserIds.push(sortStaff10.id, sortStaff2.id);

    const [sortedOverviewRes, sortedReportRes] = await Promise.all([
      request(baseUrl, "/api/admin/overview", { token: adminToken }),
      request(baseUrl, "/api/admin/staff-report", { token: adminToken }),
    ]);
    const ovStaff = sortedOverviewRes.data?.staffCompletions || [];
    const repStaff = sortedReportRes.data?.staff || [];
    const ovS2Idx = ovStaff.findIndex((s) => s.staffId === sortStaff2.id);
    const ovS10Idx = ovStaff.findIndex((s) => s.staffId === sortStaff10.id);
    const repS2Idx = repStaff.findIndex((s) => s.staffId === sortStaff2.id);
    const repS10Idx = repStaff.findIndex((s) => s.staffId === sortStaff10.id);
    const stage2OvIdx = ovStaff.findIndex((s) => s.stageOrders?.[0] === 2);
    const stage10OvIdx = ovStaff.findIndex((s) => s.stageOrders?.[0] === 10);
    const stage2RepIdx = repStaff.findIndex((s) => s.assignedStages?.[0]?.order === 2);
    const stage10RepIdx = repStaff.findIndex((s) => s.assignedStages?.[0]?.order === 10);
    record(
      "Overview & staff-report order by assigned stage number then numeric name (staff2 before staff10)",
      ovS2Idx !== -1 &&
        ovS10Idx !== -1 &&
        ovS2Idx < ovS10Idx &&
        ovS10Idx < stage2OvIdx &&
        stage2OvIdx < stage10OvIdx &&
        repS2Idx !== -1 &&
        repS10Idx !== -1 &&
        repS2Idx < repS10Idx &&
        repS10Idx < stage2RepIdx &&
        stage2RepIdx < stage10RepIdx,
      `ov=[${ovS2Idx},${ovS10Idx},${stage2OvIdx},${stage10OvIdx}], rep=[${repS2Idx},${repS10Idx},${stage2RepIdx},${stage10RepIdx}]`,
    );

    const maxAuditBeforeExport =
      (await prisma.adminAuditLog.aggregate({ _max: { id: true } }))._max.id || 0;
    const formulaStudent = await prisma.admittedStudent.create({
      data: {
        capNumber: `EXPCSV${suffix}`,
        name: "=CMD('calc')",
        course: "B.Tech",
        departmentId: selectedDepartment.departmentId,
        categoryId: selectedDepartment.categoryId,
        admissionCategory: "+NGOPENH",
        admissionRound: "CAP Round 1",
        mobile: "9999988888",
        email: "hiddenexport@example.com",
      },
    });
    createdStudentIds.add(formulaStudent.id);

    const [staffExportRes, filteredExportRes, completedExportRes] = await Promise.all([
      request(baseUrl, "/api/admin/students/export", { token: staffTokens[1] }),
      fetch(`${baseUrl}/api/admin/students/export?search=${encodeURIComponent(formulaStudent.capNumber)}`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      }),
      fetch(
        `${baseUrl}/api/admin/students/export?search=${encodeURIComponent(completedJourney.trackingId)}`,
        {
          headers: { Authorization: `Bearer ${adminToken}` },
        },
      ),
    ]);
    const filteredBuf = Buffer.from(await filteredExportRes.arrayBuffer());
    const hasUtf8Bom =
      filteredBuf.length >= 3 &&
      filteredBuf[0] === 0xef &&
      filteredBuf[1] === 0xbb &&
      filteredBuf[2] === 0xbf;
    const filteredCsv = filteredBuf.toString("utf8");
    const completedCsv = await completedExportRes.text();
    const exportAuditLogs = await prisma.adminAuditLog.findMany({
      where: { id: { gt: maxAuditBeforeExport }, action: "STUDENTS_EXPORTED" },
    });
    await prisma.adminAuditLog.deleteMany({
      where: { id: { gt: maxAuditBeforeExport } },
    });
    await prisma.admittedStudent.delete({ where: { id: formulaStudent.id } });
    createdStudentIds.delete(formulaStudent.id);

    record(
      "Admin CSV export enforces 403 for staff, filters rows, omits PII, neutralises formulas, sends BOM/no-store, and logs count",
      staffExportRes.status === 403 &&
        filteredExportRes.status === 200 &&
        (filteredExportRes.headers.get("cache-control") || "").includes("no-store") &&
        hasUtf8Bom &&
        filteredCsv.startsWith("\uFEFF") &&
        filteredCsv.includes("Application ID") &&
        filteredCsv.includes("DTE Receipt Number") &&
        filteredCsv.includes("'=CMD") &&
        filteredCsv.includes("'+NGOPENH") &&
        !filteredCsv.includes("9999988888") &&
        !filteredCsv.includes("hiddenexport@example.com") &&
        completedCsv.includes("ADMIN-TEST-2026") &&
        completedCsv.includes(selectedFeeCat.name) &&
        exportAuditLogs.length === 2 &&
        !JSON.stringify(exportAuditLogs).includes(formulaStudent.capNumber),
      `staff=${staffExportRes.status}, audits=${exportAuditLogs.length}`,
    );
  } finally {
    if (createdStaffUserIds.length > 0) {
      await prisma.staffStage.deleteMany({
        where: { userId: { in: createdStaffUserIds } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: createdStaffUserIds } },
      });
    }
    if (createdStudentIds.size > 0 || createdTrackingIds.size > 0) {
      const createdJourneys = await prisma.journey.findMany({
        where: {
          OR: [
            ...(createdStudentIds.size > 0
              ? [{ admittedStudentId: { in: [...createdStudentIds] } }]
              : []),
            ...(createdTrackingIds.size > 0
              ? [{ trackingId: { in: [...createdTrackingIds] } }]
              : []),
          ],
        },
        select: { id: true },
      });
      const createdJourneyIds = createdJourneys.map((journey) => journey.id);
      if (createdJourneyIds.length > 0) {
        await prisma.activityLog.deleteMany({
          where: { journeyId: { in: createdJourneyIds } },
        });
        await prisma.journey.deleteMany({
          where: { id: { in: createdJourneyIds } },
        });
      }
    }
    for (const student of originalStudentState) {
      await prisma.admittedStudent.update({
        where: { id: student.id },
        data: {
          failedVerifyCount: student.failedVerifyCount,
          lockedUntil: student.lockedUntil,
        },
      });
    }
    if (createdTrackingIds.size > 0) {
      const [remainingJourneys, remainingActivity, restoredStudents] = await Promise.all([
        prisma.journey.count({
          where: { trackingId: { in: [...createdTrackingIds] } },
        }),
        prisma.activityLog.count({
          where: { journey: { trackingId: { in: [...createdTrackingIds] } } },
        }),
        prisma.admittedStudent.findMany({
          where: { id: { in: originalStudentState.map((student) => student.id) } },
          select: { id: true, failedVerifyCount: true, lockedUntil: true },
        }),
      ]);
      const studentStateRestored = originalStudentState.every((original) => {
        const restored = restoredStudents.find((student) => student.id === original.id);
        return (
          restored?.failedVerifyCount === original.failedVerifyCount &&
          (restored?.lockedUntil?.getTime() ?? null) ===
            (original.lockedUntil?.getTime() ?? null)
        );
      });
      record(
        "Created journey/activity cleanup and student state restoration",
        remainingJourneys === 0 && remainingActivity === 0 && studentStateRestored,
        `journeys=${remainingJourneys}, activity=${remainingActivity}`,
      );
    }
    if (server) await new Promise((resolve) => server.close(resolve));
    await prisma.$disconnect();
  }

  const passedCount = results.filter((result) => result.passed).length;
  console.log(`\nSummary: ${passedCount}/${results.length} passed`);
  if (passedCount !== results.length) process.exitCode = 1;
}

main().catch((err) => {
  console.error("Admin test suite crashed:", err);
  process.exit(1);
});
