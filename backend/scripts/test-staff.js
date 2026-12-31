import app from "../src/app.js";
import { env } from "../src/config/env.js";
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

async function main() {
  if (env.NODE_ENV !== "development") {
    throw new Error("NODE_ENV must be 'development' to run test-staff.js.");
  }

  const seedPassword = process.env.SEED_PASSWORD;
  if (!seedPassword) {
    throw new Error("SEED_PASSWORD is required in backend/.env to run test-staff.js.");
  }

  // Pick 4 dedicated dummy students without existing journeys (near the end of seeded TEST* records).
  const candidateStudents = await prisma.admittedStudent.findMany({
    where: { capNumber: { startsWith: "TEST" }, journey: null },
    orderBy: { capNumber: "asc" },
    skip: 1180,
    take: 4,
    select: {
      id: true,
      capNumber: true,
      mobile: true,
      name: true,
      email: true,
      categoryId: true,
    },
  });

  if (candidateStudents.length < 4) {
    throw new Error("Expected at least 4 clean dummy TEST* students without journeys.");
  }

  const testStudentIds = candidateStudents.map((s) => s.id);
  const createdJourneyIds = [];

  const server = await new Promise((resolve) => {
    const srv = app.listen(0, "127.0.0.1", () => resolve(srv));
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // Log in admin + staff1..staff10 via /api/auth/login
    const adminLogin = await request(baseUrl, "/api/auth/login", {
      method: "POST",
      body: { email: "admin@example.com", password: seedPassword },
    });
    const adminToken = adminLogin.data?.token;

    const staffTokens = {};
    for (let order = 1; order <= 10; order += 1) {
      const loginRes = await request(baseUrl, "/api/auth/login", {
        method: "POST",
        body: { email: `staff${order}@example.com`, password: seedPassword },
      });
      if (loginRes.status !== 200 || !loginRes.data?.token) {
        throw new Error(`Failed login for staff${order}@example.com`);
      }
      staffTokens[order] = loginRes.data.token;
    }

    const stagesByOrder = {};
    for (let order = 1; order <= 10; order += 1) {
      const sRes = await request(baseUrl, "/api/staff/stages", {
        token: staffTokens[order],
      });
      const first = sRes.data?.stages?.[0];
      if (first) stagesByOrder[first.order] = first;
    }

    // 1. Stage list matches assignments (including Stage 8 reference metadata)
    const staff1StagesRes = await request(baseUrl, "/api/staff/stages", {
      token: staffTokens[1],
    });
    const stage1 = stagesByOrder[1];
    const stage8 = stagesByOrder[8];
    record(
      "Stage list matches assignments & Cache-Control: no-store",
      staff1StagesRes.status === 200 &&
        staff1StagesRes.data?.stages?.length === 1 &&
        stage1?.order === 1 &&
        stage1?.requiresReference === false &&
        stage8?.requiresReference === true &&
        Boolean(stage8?.referenceLabel) &&
        (staff1StagesRes.headers.get("cache-control") || "").includes("no-store"),
      `stage1Id=${stage1?.id}, stage8Ref=${stage8?.requiresReference}`,
    );

    // 2. Staff of stage 3 gets 403 on a stage 4 route
    const stage4Id = stagesByOrder[4].id;
    const staff3On4 = await request(
      baseUrl,
      `/api/staff/stages/${stage4Id}/students`,
      { token: staffTokens[3] },
    );
    record(
      "Staff of stage 3 gets 403 on stage 4 route",
      staff3On4.status === 403,
      `status=${staff3On4.status}`,
    );

    // Enter 3 students via POST /api/student/enter for pagination/search/workflow tests
    const [stA, stB, stC, stRace] = candidateStudents;
    const enterA = await request(baseUrl, "/api/student/enter", {
      method: "POST",
      body: { capNumber: stA.capNumber, mobileLast4: getLast4(stA.mobile) },
    });
    const enterB = await request(baseUrl, "/api/student/enter", {
      method: "POST",
      body: { capNumber: stB.capNumber, mobileLast4: getLast4(stB.mobile) },
    });
    const enterC = await request(baseUrl, "/api/student/enter", {
      method: "POST",
      body: { capNumber: stC.capNumber, mobileLast4: getLast4(stC.mobile) },
    });
    const enterRace = await request(baseUrl, "/api/student/enter", {
      method: "POST",
      body: { capNumber: stRace.capNumber, mobileLast4: getLast4(stRace.mobile) },
    });

    const studentTokenA = enterA.data?.token;
    const studentTokenB = enterB.data?.token;
    const tA = enterA.data?.trackingId;
    const tB = enterB.data?.trackingId;
    const tC = enterC.data?.trackingId;
    const tRace = enterRace.data?.trackingId;

    const createdRows = await prisma.journey.findMany({
      where: { admittedStudentId: { in: testStudentIds } },
      select: { id: true },
    });
    createdJourneyIds.push(...createdRows.map((j) => j.id));

    // 3. List tabs & counts; list omits mobile/email/CAP; detail includes them
    const waitList1 = await request(
      baseUrl,
      `/api/staff/stages/${stage1.id}/students?tab=waiting&page=1&pageSize=10`,
      { token: staffTokens[1] },
    );
    const rowA = (waitList1.data?.rows || []).find((r) => r.trackingId === tA);
    const listHasNoPii =
      Boolean(rowA) &&
      !("mobile" in rowA) &&
      !("email" in rowA) &&
      !("capNumber" in rowA) &&
      !JSON.stringify(rowA).includes(stA.capNumber) &&
      !JSON.stringify(rowA).includes(stA.mobile);

    const detailA = await request(baseUrl, `/api/staff/journeys/${tA}`, {
      token: staffTokens[1],
    });
    const detailHasPii =
      detailA.status === 200 &&
      detailA.data?.mobile === stA.mobile &&
      detailA.data?.email === stA.email &&
      detailA.data?.capNumber === stA.capNumber;

    // Staff 3 cannot view detail of a journey currently at stage 1 (stage 3 is LOCKED)
    const detailForbidden = await request(baseUrl, `/api/staff/journeys/${tA}`, {
      token: staffTokens[3],
    });

    record(
      "List tabs/counts accurate; list omits PII while detail includes it",
      waitList1.status === 200 &&
        waitList1.data?.counts?.waiting >= 4 &&
        listHasNoPii &&
        detailHasPii &&
        detailForbidden.status === 403 &&
        detailForbidden.data?.error?.code === "NOT_ASSIGNED",
      `waiting=${waitList1.data?.counts?.waiting}, detailForbidden=${detailForbidden.status}`,
    );

    // 4. Search matches Tracking ID only (student name / CAP returns nothing for our suffix)
    const searchHit = await request(
      baseUrl,
      `/api/staff/stages/${stage1.id}/students?tab=waiting&search=${encodeURIComponent(tA)}`,
      { token: staffTokens[1] },
    );
    const searchByCap = await request(
      baseUrl,
      `/api/staff/stages/${stage1.id}/students?tab=waiting&search=${encodeURIComponent(stA.capNumber)}`,
      { token: staffTokens[1] },
    );
    record(
      "Search matches Tracking ID only",
      searchHit.status === 200 &&
        searchHit.data?.total === 1 &&
        searchHit.data?.rows?.[0]?.trackingId === tA &&
        searchByCap.data?.total === 0,
      `hit=${searchHit.data?.total}, capSearch=${searchByCap.data?.total}`,
    );

    // 5. Pagination (pageSize=2 across >=4 waiting rows, no overlap)
    const page1 = await request(
      baseUrl,
      `/api/staff/stages/${stage1.id}/students?tab=waiting&sort=trackingId&page=1&pageSize=2`,
      { token: staffTokens[1] },
    );
    const page2 = await request(
      baseUrl,
      `/api/staff/stages/${stage1.id}/students?tab=waiting&sort=trackingId&page=2&pageSize=2`,
      { token: staffTokens[1] },
    );
    const p1Ids = (page1.data?.rows || []).map((r) => r.trackingId);
    const p2Ids = (page2.data?.rows || []).map((r) => r.trackingId);
    const noOverlap = p1Ids.length === 2 && p2Ids.length === 2 && p1Ids.every((id) => !p2Ids.includes(id));
    record(
      "Pagination returns stable non-overlapping slices",
      noOverlap,
      `p1=${p1Ids.join(",")}, p2=${p2Ids.join(",")}`,
    );

    // 6. Completing stage 2 while stage 1 is PENDING -> 409 PREVIOUS_STAGE_INCOMPLETE
    const stage2Id = stagesByOrder[2].id;
    const prematureComplete = await request(
      baseUrl,
      `/api/staff/journeys/${tA}/stages/${stage2Id}/complete`,
      { method: "POST", token: staffTokens[2], body: {} },
    );
    record(
      "Completing stage 2 while stage 1 is PENDING -> 409",
      prematureComplete.status === 409 &&
        prematureComplete.data?.error?.code === "PREVIOUS_STAGE_INCOMPLETE",
      `status=${prematureComplete.status}, code=${prematureComplete.data?.error?.code}`,
    );

    // 7. Completing stage 1 unlocks stage 2 & writes 1 log row
    const comp1 = await request(
      baseUrl,
      `/api/staff/journeys/${tA}/stages/${stage1.id}/complete`,
      { method: "POST", token: staffTokens[1], body: {} },
    );
    const detailAfter1 = await request(baseUrl, `/api/staff/journeys/${tA}`, {
      token: staffTokens[1],
    });
    const compTab1 = await request(
      baseUrl,
      `/api/staff/stages/${stage1.id}/students?tab=completed&search=${encodeURIComponent(tA)}`,
      { token: staffTokens[1] },
    );
    const stage2State = detailAfter1.data?.stages?.find((s) => s.order === 2);
    record(
      "Completing stage 1 unlocks stage 2 and writes 1 log row",
      comp1.status === 200 &&
        stage2State?.status === "PENDING" &&
        detailAfter1.data?.history?.length === 1 &&
        detailAfter1.data?.history?.[0]?.action === "STAGE_COMPLETED" &&
        compTab1.data?.total === 1,
      `stage2=${stage2State?.status}, logs=${detailAfter1.data?.history?.length}`,
    );

    // 8. Completing same stage twice -> 409 STAGE_NOT_PENDING, still 1 log row
    const dupComp1 = await request(
      baseUrl,
      `/api/staff/journeys/${tA}/stages/${stage1.id}/complete`,
      { method: "POST", token: staffTokens[1], body: {} },
    );
    const afterDupLogs = await prisma.activityLog.count({
      where: { journey: { trackingId: tA }, action: "STAGE_COMPLETED" },
    });
    record(
      "Completing same stage twice -> 409 and still 1 log row",
      dupComp1.status === 409 &&
        dupComp1.data?.error?.code === "STAGE_NOT_PENDING" &&
        afterDupLogs === 1,
      `status=${dupComp1.status}, logs=${afterDupLogs}`,
    );

    // 9. 5 simultaneous completes on stRace stage 1 -> 1x 200 and 4x 409
    const raceResults = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(
          baseUrl,
          `/api/staff/journeys/${tRace}/stages/${stage1.id}/complete`,
          { method: "POST", token: staffTokens[1], body: {} },
        ),
      ),
    );
    const okRaceCount = raceResults.filter((r) => r.status === 200).length;
    const conflictRaceCount = raceResults.filter(
      (r) => r.status === 409 && r.data?.error?.code === "STAGE_NOT_PENDING",
    ).length;
    record(
      "5 simultaneous completes yield 1x 200 and 4x 409",
      okRaceCount === 1 && conflictRaceCount === 4,
      `ok=${okRaceCount}, conflict=${conflictRaceCount}`,
    );

    // 10. Category confirmation/change (dynamically lookup categories; no hardcoded names/ids)
    const catListRes = await request(baseUrl, "/api/staff/categories", {
      token: staffTokens[1],
    });
    const cats = catListRes.data?.categories || [];
    const currentCat = detailAfter1.data?.category;
    const targetCatA = cats.find((c) => c.name !== currentCat) || cats[0];
    const sameCatRes = await request(
      baseUrl,
      `/api/staff/journeys/${tA}/category`,
      {
        method: "PATCH",
        token: staffTokens[1],
        body: { categoryId: targetCatA.id },
      },
    );
    const noopCatRes = await request(
      baseUrl,
      `/api/staff/journeys/${tA}/category`,
      {
        method: "PATCH",
        token: staffTokens[1],
        body: { categoryId: targetCatA.id },
      },
    );
    const catLogsCount = await prisma.activityLog.count({
      where: { journey: { trackingId: tA }, action: "CATEGORY_CHANGED" },
    });
    const staff2CatRes = await request(
      baseUrl,
      `/api/staff/journeys/${tA}/category`,
      {
        method: "PATCH",
        token: staffTokens[2],
        body: { categoryId: targetCatA.id },
      },
    );
    record(
      "Category change logs once; same-category no-op; unassigned staff 403",
      cats.length >= 2 &&
        sameCatRes.status === 200 &&
        sameCatRes.data?.changed === true &&
        noopCatRes.status === 200 &&
        noopCatRes.data?.changed === false &&
        catLogsCount === 1 &&
        staff2CatRes.status === 403 &&
        staff2CatRes.data?.error?.code === "NOT_ASSIGNED",
      `logs=${catLogsCount}, staff2Status=${staff2CatRes.status}`,
    );

    const [catStaffDetail, catStudentDetail, catAdminDetail, catAdminList, dbJourneyCat, dbStudentCat] =
      await Promise.all([
        request(baseUrl, `/api/staff/journeys/${tA}`, { token: staffTokens[1] }),
        request(baseUrl, "/api/student/journey", { token: studentTokenA }),
        request(baseUrl, `/api/admin/journeys/${tA}`, { token: adminToken }),
        request(baseUrl, `/api/admin/students?search=${encodeURIComponent(tA)}`, { token: adminToken }),
        prisma.journey.findUnique({ where: { trackingId: tA }, select: { categoryId: true } }),
        prisma.admittedStudent.findUnique({ where: { id: stA.id }, select: { categoryId: true } }),
      ]);
    const adminRowA = catAdminList.data?.rows?.find((r) => r.trackingId === tA);
    record(
      "Category change updates Journey.categoryId & all screens while AdmittedStudent.categoryId stays unchanged",
      catStaffDetail.data?.categoryName === targetCatA.name &&
        catStudentDetail.data?.categoryName === targetCatA.name &&
        catAdminDetail.data?.category?.name === targetCatA.name &&
        adminRowA?.categoryName === targetCatA.name &&
        dbJourneyCat?.categoryId === targetCatA.id &&
        dbStudentCat?.categoryId === stA.categoryId,
      `journeyCat=${dbJourneyCat?.categoryId}, studentOrigCat=${dbStudentCat?.categoryId}`,
    );

    // 11. Advance tA sequentially through Stage 2..5, then test correction cascade on Stage 2
    for (let ord = 2; ord <= 5; ord += 1) {
      const r = await request(
        baseUrl,
        `/api/staff/journeys/${tA}/stages/${stagesByOrder[ord].id}/complete`,
        { method: "POST", token: staffTokens[ord], body: {} },
      );
      if (r.status !== 200) {
        throw new Error(`Unexpected failure advancing tA stage ${ord}: ${r.status}`);
      }
    }

    // 12. Correction validation (< 10 chars -> 400 REASON_INVALID)
    const shortReasonRes = await request(
      baseUrl,
      `/api/staff/journeys/${tA}/stages/${stage2Id}/correct`,
      {
        method: "POST",
        token: staffTokens[2],
        body: { reason: "too short" },
      },
    );
    record(
      "Correction reason shorter than 10 chars -> 400 REASON_INVALID",
      shortReasonRes.status === 400 &&
        shortReasonRes.data?.error?.code === "REASON_INVALID",
      `status=${shortReasonRes.status}`,
    );

    // 13. Correct stage 2 after stages 1..5 complete -> stage 2 PENDING, 3..10 LOCKED,
    // original 5 STAGE_COMPLETED logs intact, 5 new STAGE_RESET logs (stages 2,3,4,5,6) sharing correctionEventId
    const correctReason = "Original form signature missing at reception re-check.";
    const correct2Res = await request(
      baseUrl,
      `/api/staff/journeys/${tA}/stages/${stage2Id}/correct`,
      {
        method: "POST",
        token: staffTokens[2],
        body: { reason: correctReason },
      },
    );
    const detailAfterCorrect2 = await request(baseUrl, `/api/staff/journeys/${tA}`, {
      token: staffTokens[2],
    });
    const stagesAfterC2 = detailAfterCorrect2.data?.stages || [];
    const s2After = stagesAfterC2.find((s) => s.order === 2);
    const s3To10Locked = stagesAfterC2
      .filter((s) => s.order >= 3)
      .every((s) => s.status === "LOCKED");
    const origCompletedCount = (detailAfterCorrect2.data?.history || []).filter(
      (h) => h.action === "STAGE_COMPLETED",
    ).length;
    const resetEntries = (detailAfterCorrect2.data?.history || []).filter(
      (h) => h.correctionEventId === correct2Res.data?.correctionEventId,
    );
    record(
      "Correcting stage 2 cascades locks to 3-10, keeps original logs, logs changed stages",
      correct2Res.status === 200 &&
        s2After?.status === "PENDING" &&
        s3To10Locked &&
        origCompletedCount === 5 &&
        resetEntries.length === 5 &&
        resetEntries.every((r) => r.reason === correctReason),
      `origLogs=${origCompletedCount}, resetLogs=${resetEntries.length}, eventId=${Boolean(correct2Res.data?.correctionEventId)}`,
    );

    // 14. Complete tB sequentially through Stage 10, enforcing Stage 7 Fee Category + Stage 8 receipt rules
    for (let ord = 1; ord <= 6; ord += 1) {
      const r = await request(
        baseUrl,
        `/api/staff/journeys/${tB}/stages/${stagesByOrder[ord].id}/complete`,
        { method: "POST", token: staffTokens[ord], body: {} },
      );
      if (r.status !== 200) {
        throw new Error(`Failed tB stage ${ord}: ${r.status}`);
      }
    }

    const [feeListRes, stuBeforeFee, staffBeforeFee, s7MissingFee, nonStage7PatchFee] = await Promise.all([
      request(baseUrl, "/api/staff/fee-categories", { token: staffTokens[7] }),
      request(baseUrl, "/api/student/journey", { token: studentTokenB }),
      request(baseUrl, `/api/staff/journeys/${tB}`, { token: staffTokens[7] }),
      request(baseUrl, `/api/staff/journeys/${tB}/stages/${stagesByOrder[7].id}/complete`, {
        method: "POST",
        token: staffTokens[7],
        body: {},
      }),
      request(baseUrl, `/api/staff/journeys/${tB}/fee-category`, {
        method: "PATCH",
        token: staffTokens[1],
        body: { feeCategoryId: 1 },
      }),
    ]);
    const feeList = feeListRes.data?.feeCategories || [];
    const obcFee = feeList.find((f) => f.code === "OBC") || feeList[0];
    const openFee = feeList.find((f) => f.code === "OPEN_MANG_QUOTA") || feeList[1] || feeList[0];
    const setFee1 = await request(baseUrl, `/api/staff/journeys/${tB}/fee-category`, {
      method: "PATCH",
      token: staffTokens[7],
      body: { feeCategoryId: openFee.id },
    });
    const setFee2 = await request(baseUrl, `/api/staff/journeys/${tB}/fee-category`, {
      method: "PATCH",
      token: staffTokens[7],
      body: { feeCategoryId: obcFee.id },
    });
    const [stuAfterFee, staffAfterFee, feeLogsCount] = await Promise.all([
      request(baseUrl, "/api/student/journey", { token: studentTokenB }),
      request(baseUrl, `/api/staff/journeys/${tB}`, { token: staffTokens[7] }),
      prisma.activityLog.count({
        where: { journey: { trackingId: tB }, action: "FEE_CATEGORY_CHANGED" },
      }),
    ]);
    const s7CompleteOk = await request(
      baseUrl,
      `/api/staff/journeys/${tB}/stages/${stagesByOrder[7].id}/complete`,
      { method: "POST", token: staffTokens[7], body: {} },
    );
    const feeLockedAfterComplete = await request(
      baseUrl,
      `/api/staff/journeys/${tB}/fee-category`,
      {
        method: "PATCH",
        token: staffTokens[7],
        body: { feeCategoryId: openFee.id },
      },
    );
    record(
      "Stage 7 Fee Category required, editable only while PENDING, logged, and shown with 237 insurance",
      feeList.length === 15 &&
        stuBeforeFee.data?.feeSummary?.selected === false &&
        stuBeforeFee.data?.feeSummary?.statusText === "To be confirmed" &&
        staffBeforeFee.data?.feeSummary?.selected === false &&
        s7MissingFee.status === 400 &&
        s7MissingFee.data?.error?.code === "FEE_CATEGORY_REQUIRED" &&
        nonStage7PatchFee.status === 403 &&
        setFee1.status === 200 &&
        setFee2.status === 200 &&
        feeLogsCount === 2 &&
        stuAfterFee.data?.feeSummary?.selected === true &&
        stuAfterFee.data?.feeSummary?.insuranceFee === 237 &&
        stuAfterFee.data?.feeSummary?.totalPayable === obcFee.totalPayable &&
        staffAfterFee.data?.feeCategoryId === obcFee.id &&
        s7CompleteOk.status === 200 &&
        feeLockedAfterComplete.status === 409 &&
        feeLockedAfterComplete.data?.error?.code === "STAGE_NOT_PENDING",
      `fees=${feeList.length}, missing=${s7MissingFee.status}, logs=${feeLogsCount}, locked=${feeLockedAfterComplete.status}`,
    );

    const s8MissingRef = await request(
      baseUrl,
      `/api/staff/journeys/${tB}/stages/${stage8.id}/complete`,
      { method: "POST", token: staffTokens[8], body: {} },
    );
    const s8InvalidRef = await request(
      baseUrl,
      `/api/staff/journeys/${tB}/stages/${stage8.id}/complete`,
      { method: "POST", token: staffTokens[8], body: { referenceNumber: "A!" } },
    );
    const s8ValidRef = await request(
      baseUrl,
      `/api/staff/journeys/${tB}/stages/${stage8.id}/complete`,
      {
        method: "POST",
        token: staffTokens[8],
        body: { referenceNumber: " DTE-2026/0891.A " },
      },
    );
    const detailBAt8 = await request(baseUrl, `/api/staff/journeys/${tB}`, {
      token: staffTokens[8],
    });
    const stage8Data = detailBAt8.data?.stages?.find((s) => s.order === 8);
    const stage8Log = detailBAt8.data?.history?.find(
      (h) => h.stageOrder === 8 && h.action === "STAGE_COMPLETED",
    );
    record(
      "Stage 8 reference validation (400 missing/invalid, 200 valid stored & logged)",
      s8MissingRef.status === 400 &&
        s8MissingRef.data?.error?.code === "REFERENCE_REQUIRED" &&
        s8InvalidRef.status === 400 &&
        s8InvalidRef.data?.error?.code === "REFERENCE_INVALID" &&
        s8ValidRef.status === 200 &&
        stage8Data?.referenceNumber === "DTE-2026/0891.A" &&
        stage8Log?.referenceNumber === "DTE-2026/0891.A",
      `missing=${s8MissingRef.status}, invalid=${s8InvalidRef.status}, ref="${stage8Data?.referenceNumber}"`,
    );

    // Finish Stage 9 & 10 -> journey COMPLETED
    await request(
      baseUrl,
      `/api/staff/journeys/${tB}/stages/${stagesByOrder[9].id}/complete`,
      { method: "POST", token: staffTokens[9], body: {} },
    );
    const comp10 = await request(
      baseUrl,
      `/api/staff/journeys/${tB}/stages/${stagesByOrder[10].id}/complete`,
      { method: "POST", token: staffTokens[10], body: {} },
    );
    const detailBCompleted = await request(baseUrl, `/api/staff/journeys/${tB}`, {
      token: staffTokens[10],
    });
    record(
      "Completing all 10 stages marks journey COMPLETED",
      comp10.status === 200 &&
        comp10.data?.journeyCompleted === true &&
        detailBCompleted.data?.status === "COMPLETED",
      `status=${detailBCompleted.data?.status}`,
    );

    // 15. Correcting stage 10 after completion reverts journey to IN_PROGRESS
    const correct10 = await request(
      baseUrl,
      `/api/staff/journeys/${tB}/stages/${stagesByOrder[10].id}/correct`,
      {
        method: "POST",
        token: staffTokens[10],
        body: { reason: "ID card photograph blurred, reprinting new card." },
      },
    );
    const detailBAfterCorrect10 = await request(
      baseUrl,
      `/api/staff/journeys/${tB}`,
      { token: staffTokens[10] },
    );
    const stage10After = detailBAfterCorrect10.data?.stages?.find(
      (s) => s.order === 10,
    );
    record(
      "Correcting stage 10 after full completion reverts journey to IN_PROGRESS",
      correct10.status === 200 &&
        detailBAfterCorrect10.data?.status === "IN_PROGRESS" &&
        stage10After?.status === "PENDING",
      `status=${detailBAfterCorrect10.data?.status}, stage10=${stage10After?.status}`,
    );

    // 16. Student token on staff routes -> 401; Admin token on stage actions -> 403
    const studentOnStaff = await request(baseUrl, "/api/staff/stages", {
      token: studentTokenA,
    });
    const adminOnStageComplete = await request(
      baseUrl,
      `/api/staff/journeys/${tC}/stages/${stage1.id}/complete`,
      { method: "POST", token: adminToken, body: {} },
    );
    const adminOnStaffStages = await request(baseUrl, "/api/staff/stages", {
      token: adminToken,
    });
    record(
      "Student token on staff routes -> 401; Admin token on stage actions -> 403",
      studentOnStaff.status === 401 &&
        adminOnStageComplete.status === 403 &&
        adminOnStaffStages.status === 403,
      `student=${studentOnStaff.status}, adminComplete=${adminOnStageComplete.status}, adminStages=${adminOnStaffStages.status}`,
    );

    // 17. GET /api/staff/departments returns [{ id, name }] ordered by name with no-store
    const deptsRes = await request(baseUrl, "/api/staff/departments", {
      token: staffTokens[1],
    });
    const studentOnDepts = await request(baseUrl, "/api/staff/departments", {
      token: studentTokenA,
    });
    const deptList = deptsRes.data?.departments || [];
    const sortedNames = [...deptList.map((d) => d.name)].sort((a, b) =>
      a.localeCompare(b),
    );
    const exactShape = deptList.every(
      (d) =>
        Number.isInteger(d.id) &&
        typeof d.name === "string" &&
        Object.keys(d).length === 2,
    );
    record(
      "GET /api/staff/departments returns [{ id, name }] sorted by name with no-store",
      deptsRes.status === 200 &&
        (deptsRes.headers.get("cache-control") || "").includes("no-store") &&
        deptList.length === 6 &&
        exactShape &&
        JSON.stringify(deptList.map((d) => d.name)) === JSON.stringify(sortedNames) &&
        studentOnDepts.status === 401,
      `count=${deptList.length}, first="${deptList[0]?.name}"`,
    );

    // 18. Two-stage / two-staff revert & re-complete behaviour on tC
    const cStage1Comp = await request(
      baseUrl,
      `/api/staff/journeys/${tC}/stages/${stage1.id}/complete`,
      { method: "POST", token: staffTokens[1], body: {} },
    );
    const stage2IdC = stagesByOrder[2].id;
    const cStage2WaitBefore = await request(
      baseUrl,
      `/api/staff/stages/${stage2IdC}/students?tab=waiting&search=${tC}`,
      { token: staffTokens[2] },
    );
    const cStage2Comp = await request(
      baseUrl,
      `/api/staff/journeys/${tC}/stages/${stage2IdC}/complete`,
      { method: "POST", token: staffTokens[2], body: {} },
    );
    const cRevert1 = await request(
      baseUrl,
      `/api/staff/journeys/${tC}/stages/${stage1.id}/correct`,
      {
        method: "POST",
        token: staffTokens[1],
        body: { reason: "Reproduce two-staff revert consistency check" },
      },
    );
    const [s1WaitAfterRev, s1CompAfterRev, s2WaitAfterRev, s2CompAfterRev, s2DetailAfterRev, s2CompBlocked] =
      await Promise.all([
        request(baseUrl, `/api/staff/stages/${stage1.id}/students?tab=waiting&search=${tC}`, { token: staffTokens[1] }),
        request(baseUrl, `/api/staff/stages/${stage1.id}/students?tab=completed&search=${tC}`, { token: staffTokens[1] }),
        request(baseUrl, `/api/staff/stages/${stage2IdC}/students?tab=waiting&search=${tC}`, { token: staffTokens[2] }),
        request(baseUrl, `/api/staff/stages/${stage2IdC}/students?tab=completed&search=${tC}`, { token: staffTokens[2] }),
        request(baseUrl, `/api/staff/journeys/${tC}`, { token: staffTokens[2] }),
        request(baseUrl, `/api/staff/journeys/${tC}/stages/${stage2IdC}/complete`, {
          method: "POST",
          token: staffTokens[2],
          body: {},
        }),
      ]);
    const cRecomplete1 = await request(
      baseUrl,
      `/api/staff/journeys/${tC}/stages/${stage1.id}/complete`,
      { method: "POST", token: staffTokens[1], body: {} },
    );
    const [s2WaitAfterRecomp, s2DetailAfterRecomp] = await Promise.all([
      request(baseUrl, `/api/staff/stages/${stage2IdC}/students?tab=waiting&search=${tC}`, { token: staffTokens[2] }),
      request(baseUrl, `/api/staff/journeys/${tC}`, { token: staffTokens[2] }),
    ]);
    record(
      "Two-staff revert returns Stage 1 to waiting, locks Stage 2 across queues/actions, and allows re-completing Stage 1",
      cStage1Comp.status === 200 &&
        cStage2WaitBefore.data?.rows?.some((r) => r.trackingId === tC) &&
        cStage2Comp.status === 200 &&
        cRevert1.status === 200 &&
        s1WaitAfterRev.data?.rows?.some((r) => r.trackingId === tC) &&
        !s1CompAfterRev.data?.rows?.some((r) => r.trackingId === tC) &&
        !s2WaitAfterRev.data?.rows?.some((r) => r.trackingId === tC) &&
        !s2CompAfterRev.data?.rows?.some((r) => r.trackingId === tC) &&
        s2DetailAfterRev.status === 403 &&
        s2DetailAfterRev.data?.error?.code === "NOT_ASSIGNED" &&
        s2CompBlocked.status === 409 &&
        s2CompBlocked.data?.error?.code === "PREVIOUS_STAGE_INCOMPLETE" &&
        cRecomplete1.status === 200 &&
        s2WaitAfterRecomp.data?.rows?.some((r) => r.trackingId === tC) &&
        s2DetailAfterRecomp.status === 200,
      `revS2Detail=${s2DetailAfterRev.status}, revS2Complete=${s2CompBlocked.data?.error?.code}, reUnlock=${s2DetailAfterRecomp.status}`,
    );

    // 19. Stage 3 document submission form: saves once with staff & timestamp, then locks; Stage 3 completion unchanged
    const cStage2Complete = await request(
      baseUrl,
      `/api/staff/journeys/${tC}/stages/${stage2IdC}/complete`,
      { method: "POST", token: staffTokens[2], body: {} },
    );
    const s3DetailBefore = await request(baseUrl, `/api/staff/journeys/${tC}`, {
      token: staffTokens[3],
    });
    const activeAdmDocs = s3DetailBefore.data?.admissionDocuments || [];
    const docPayloadItems = activeAdmDocs.map((doc, idx) => ({
      documentId: doc.id,
      submitted: idx < 3,
      copyType: idx === 0 ? "ORIGINAL" : idx < 3 ? "XEROX" : null,
    }));
    const docCatId = cats[0].id;

    const docSubWrongRole = await request(
      baseUrl,
      `/api/staff/journeys/${tC}/document-submission`,
      {
        method: "POST",
        token: staffTokens[2],
        body: { categoryId: docCatId, items: docPayloadItems },
      },
    );
    const docSubBadItems = await request(
      baseUrl,
      `/api/staff/journeys/${tC}/document-submission`,
      {
        method: "POST",
        token: staffTokens[3],
        body: {
          categoryId: docCatId,
          items: activeAdmDocs.map((doc, idx) => ({
            documentId: doc.id,
            submitted: idx === 0,
            copyType: null,
          })),
        },
      },
    );
    const docSubOk = await request(
      baseUrl,
      `/api/staff/journeys/${tC}/document-submission`,
      {
        method: "POST",
        token: staffTokens[3],
        body: { categoryId: docCatId, items: docPayloadItems },
      },
    );
    const docSubDuplicate = await request(
      baseUrl,
      `/api/staff/journeys/${tC}/document-submission`,
      {
        method: "POST",
        token: staffTokens[3],
        body: { categoryId: docCatId, items: docPayloadItems },
      },
    );
    const s3DetailAfter = await request(baseUrl, `/api/staff/journeys/${tC}`, {
      token: staffTokens[3],
    });
    const cStage3Complete = await request(
      baseUrl,
      `/api/staff/journeys/${tC}/stages/${stagesByOrder[3].id}/complete`,
      { method: "POST", token: staffTokens[3], body: {} },
    );

    const savedReceipt = s3DetailAfter.data?.documentSubmission;
    const receiptHasNoContact =
      savedReceipt &&
      !("mobile" in savedReceipt) &&
      !("email" in savedReceipt) &&
      !JSON.stringify(savedReceipt).includes(stC.mobile) &&
      !JSON.stringify(savedReceipt).includes(stC.email);

    record(
      "Stage 3 document submission saves once with staff & timestamp, locks, omits contact in receipt, and leaves Stage 3 completion unchanged",
      cStage2Complete.status === 200 &&
        s3DetailBefore.data?.documentSubmission === null &&
        activeAdmDocs.length === 18 &&
        docSubWrongRole.status === 403 &&
        docSubBadItems.status === 400 &&
        docSubOk.status === 201 &&
        docSubDuplicate.status === 409 &&
        docSubDuplicate.data?.error?.code === "ALREADY_SUBMITTED" &&
        savedReceipt?.locked === true &&
        savedReceipt?.submittedCount === 3 &&
        savedReceipt?.totalCount === 18 &&
        savedReceipt?.candidateName === stC.name &&
        savedReceipt?.applicationId === stC.capNumber &&
        savedReceipt?.departmentName === s3DetailAfter.data?.department &&
        savedReceipt?.categoryName === cats[0].name &&
        Boolean(savedReceipt?.submittedByName) &&
        Boolean(savedReceipt?.submittedAt) &&
        receiptHasNoContact &&
        cStage3Complete.status === 200,
      `docs=${activeAdmDocs.length}, wrongRole=${docSubWrongRole.status}, bad=${docSubBadItems.status}, save=${docSubOk.status}, dup=${docSubDuplicate.status}, s3Complete=${cStage3Complete.status}`,
    );
  } finally {
    // Delete ActivityLog rows first (ActivityLog.journey has onDelete: Restrict),
    // then delete test Journey rows (JourneyStage cascades), and restore student lock fields.
    if (createdJourneyIds.length > 0) {
      await prisma.activityLog.deleteMany({
        where: { journeyId: { in: createdJourneyIds } },
      });
      await prisma.journey.deleteMany({
        where: { id: { in: createdJourneyIds } },
      });
    }
    await prisma.admittedStudent.updateMany({
      where: { id: { in: testStudentIds } },
      data: { failedVerifyCount: 0, lockedUntil: null },
    });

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
  console.error("Staff test suite crashed:", err);
  await prisma.$disconnect();
  process.exit(1);
});
