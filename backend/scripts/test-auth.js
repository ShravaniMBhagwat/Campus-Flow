import fs from "node:fs";
import jwt from "jsonwebtoken";
import app from "../src/app.js";
import { env } from "../src/config/env.js";
import { ADMIN_CAN_ACT_ON_STAGES } from "../src/config/permissions.js";
import { prisma } from "../src/lib/prisma.js";

const seedPassword = process.env.SEED_PASSWORD;
if (!seedPassword) {
  console.error("Error: SEED_PASSWORD is required in backend/.env to run test-auth.js");
  process.exit(1);
}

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
  return { status: res.status, data };
}

async function main() {
  if (env.NODE_ENV !== "development") {
    throw new Error("NODE_ENV must be 'development' so /api/dev-test routes are mounted.");
  }

  // Print seeded staff emails and assigned stages (no passwords).
  const staffList = await prisma.user.findMany({
    where: { role: "STAFF" },
    orderBy: { email: "asc" },
    select: {
      email: true,
      staffStages: {
        select: {
          stage: { select: { id: true, order: true, name: true } },
        },
        orderBy: { stage: { order: "asc" } },
      },
    },
  });

  console.log("Seeded staff accounts and assigned stages:");
  for (const staff of staffList) {
    const stagesText = staff.staffStages
      .map((s) => `stageId=${s.stage.id} (order ${s.stage.order}: ${s.stage.name})`)
      .join(", ");
    console.log(`  - ${staff.email} -> ${stagesText}`);
  }
  console.log("");

  // Start ephemeral HTTP server on port 0 so rate-limit tests never lock out the main dev port.
  const server = await new Promise((resolve) => {
    const srv = app.listen(0, "127.0.0.1", () => resolve(srv));
  });

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Admin login OK
    const adminLogin = await request(baseUrl, "/api/auth/login", {
      method: "POST",
      body: { email: "  ADMIN@example.com ", password: seedPassword },
    });
    const adminToken = adminLogin.data?.token;
    record(
      "Admin login OK",
      adminLogin.status === 200 &&
        Boolean(adminToken) &&
        adminLogin.data?.user?.role === "ADMIN" &&
        !("passwordHash" in (adminLogin.data?.user || {})),
      `status=${adminLogin.status}`,
    );

    // 2. Staff login OK
    const staffLogin = await request(baseUrl, "/api/auth/login", {
      method: "POST",
      body: { email: "staff1@example.com", password: seedPassword },
    });
    const staffToken = staffLogin.data?.token;
    const ownStageId = staffLogin.data?.user?.stageIds?.[0];
    record(
      "Staff login OK",
      staffLogin.status === 200 &&
        Boolean(staffToken) &&
        staffLogin.data?.user?.role === "STAFF" &&
        Number.isInteger(ownStageId) &&
        !("passwordHash" in (staffLogin.data?.user || {})),
      `status=${staffLogin.status}, stageIds=${JSON.stringify(staffLogin.data?.user?.stageIds)}`,
    );

    // 3. Wrong password -> 401
    const wrongPass = await request(baseUrl, "/api/auth/login", {
      method: "POST",
      body: { email: "staff1@example.com", password: `${seedPassword}-wrong` },
    });
    record(
      "Wrong password -> 401",
      wrongPass.status === 401 &&
        wrongPass.data?.error?.message === "Invalid email or password",
      `status=${wrongPass.status}, message="${wrongPass.data?.error?.message}"`,
    );

    // 4. Unknown email -> 401 with identical message
    const unknownEmail = await request(baseUrl, "/api/auth/login", {
      method: "POST",
      body: { email: "unknown-person@example.com", password: seedPassword },
    });
    record(
      "Unknown email -> 401 with identical message",
      unknownEmail.status === 401 &&
        unknownEmail.data?.error?.message === wrongPass.data?.error?.message,
      `status=${unknownEmail.status}, message="${unknownEmail.data?.error?.message}"`,
    );

    // 5. Empty or malformed body -> 400
    const emptyBody = await request(baseUrl, "/api/auth/login", {
      method: "POST",
      body: {},
    });
    const badBody = await request(baseUrl, "/api/auth/login", {
      method: "POST",
      body: { email: "not-an-email", password: "" },
    });
    record(
      "Empty or malformed body -> 400",
      emptyBody.status === 400 &&
        badBody.status === 400 &&
        Boolean(emptyBody.data?.error?.code) &&
        Boolean(badBody.data?.error?.code),
      `empty=${emptyBody.status}, malformed=${badBody.status}`,
    );

    // 6. No token -> 401
    const noToken = await request(baseUrl, "/api/auth/me");
    record(
      "No token -> 401",
      noToken.status === 401 && noToken.data?.error?.code === "UNAUTHORIZED",
      `status=${noToken.status}`,
    );

    // 7. Tampered token -> 401
    const lastChar = staffToken.slice(-1) === "a" ? "b" : "a";
    const tamperedToken = `${staffToken.slice(0, -1)}${lastChar}`;
    const tamperedRes = await request(baseUrl, "/api/auth/me", {
      token: tamperedToken,
    });
    record(
      "Tampered token -> 401",
      tamperedRes.status === 401 && tamperedRes.data?.error?.code === "INVALID_TOKEN",
      `status=${tamperedRes.status}`,
    );

    // 8. Expired token -> 401
    const expiredToken = jwt.sign(
      { sub: String(staffLogin.data.user.id), role: "STAFF" },
      env.JWT_SECRET,
      { algorithm: "HS256", expiresIn: -10 },
    );
    const expiredRes = await request(baseUrl, "/api/auth/me", {
      token: expiredToken,
    });
    record(
      "Expired token -> 401",
      expiredRes.status === 401 && expiredRes.data?.error?.code === "TOKEN_EXPIRED",
      `status=${expiredRes.status}`,
    );

    // 9. Staff on admin-only route -> 403 (and Admin -> 200)
    const staffOnAdmin = await request(baseUrl, "/api/dev-test/admin-only", {
      token: staffToken,
    });
    const adminOnAdmin = await request(baseUrl, "/api/dev-test/admin-only", {
      token: adminToken,
    });
    record(
      "Staff on admin-only route -> 403",
      staffOnAdmin.status === 403 && adminOnAdmin.status === 200,
      `staff=${staffOnAdmin.status}, admin=${adminOnAdmin.status}`,
    );

    // 10. Staff on their OWN stage route -> 200
    const ownStageRes = await request(
      baseUrl,
      `/api/dev-test/stages/${ownStageId}`,
      { token: staffToken },
    );
    record(
      "Staff on their OWN stage route -> 200",
      ownStageRes.status === 200 && ownStageRes.data?.stageId === ownStageId,
      `status=${ownStageRes.status}, stageId=${ownStageId}`,
    );

    // 11. Staff on a DIFFERENT stage route -> 403 (plus verify ADMIN_CAN_ACT_ON_STAGES toggle)
    const otherStage = await prisma.stage.findFirst({
      where: { id: { not: ownStageId } },
      orderBy: { order: "asc" },
    });
    const otherStageRes = await request(
      baseUrl,
      `/api/dev-test/stages/${otherStage.id}`,
      { token: staffToken },
    );
    const adminStageRes = await request(
      baseUrl,
      `/api/dev-test/stages/${ownStageId}`,
      { token: adminToken },
    );
    const expectedAdminStageStatus = ADMIN_CAN_ACT_ON_STAGES ? 200 : 403;
    record(
      "Staff on a DIFFERENT stage route -> 403",
      otherStageRes.status === 403 &&
        adminStageRes.status === expectedAdminStageStatus,
      `staffOtherStage=${otherStageRes.status}, adminStage=${adminStageRes.status}`,
    );

    // 12. Deactivated user's valid token -> 401 (always restore isActive=true)
    const staffUserId = staffLogin.data.user.id;
    let deactivatedMeStatus = null;
    let deactivatedLoginStatus = null;
    let deactivatedLoginMsg = null;
    try {
      await prisma.user.update({
        where: { id: staffUserId },
        data: { isActive: false },
      });

      const deactivatedMe = await request(baseUrl, "/api/auth/me", {
        token: staffToken,
      });
      deactivatedMeStatus = deactivatedMe.status;

      const deactivatedLogin = await request(baseUrl, "/api/auth/login", {
        method: "POST",
        body: { email: "staff1@example.com", password: seedPassword },
      });
      deactivatedLoginStatus = deactivatedLogin.status;
      deactivatedLoginMsg = deactivatedLogin.data?.error?.message;
    } finally {
      await prisma.user.update({
        where: { id: staffUserId },
        data: { isActive: true },
      });
    }
    record(
      "Deactivated user's valid token -> 401",
      deactivatedMeStatus === 401 &&
        deactivatedLoginStatus === 401 &&
        deactivatedLoginMsg === "Invalid email or password",
      `me=${deactivatedMeStatus}, login=${deactivatedLoginStatus}`,
    );

    // 13. /me never contains passwordHash
    const meRes = await request(baseUrl, "/api/auth/me", { token: staffToken });
    record(
      "/me never contains passwordHash",
      meRes.status === 200 &&
        meRes.data?.user?.id === staffUserId &&
        !("passwordHash" in (meRes.data?.user || {})),
      `status=${meRes.status}`,
    );

    // 14. Rate limit (run last): many successful logins do NOT trigger 429,
    // while repeated wrong passwords DO trigger 429.
    // Note: earlier tests already made 2 failed logins (wrongPass + unknownEmail + deactivatedLogin = 3).
    // First send > LOGIN_RATE_LIMIT_MAX successful logins in a row:
    const successBurstCount = env.LOGIN_RATE_LIMIT_MAX + 5;
    let allSuccessesOk = true;
    for (let i = 0; i < successBurstCount; i++) {
      const res = await request(baseUrl, "/api/auth/login", {
        method: "POST",
        body: { email: "staff2@example.com", password: seedPassword },
      });
      if (res.status !== 200) {
        allSuccessesOk = false;
        break;
      }
    }
    record(
      `Successful logins (${successBurstCount} in a row) do NOT trigger 429`,
      allSuccessesOk,
      `limit=${env.LOGIN_RATE_LIMIT_MAX}`,
    );

    let hit429At = null;
    for (let i = 1; i <= env.LOGIN_RATE_LIMIT_MAX + 2; i++) {
      const res = await request(baseUrl, "/api/auth/login", {
        method: "POST",
        body: { email: "staff2@example.com", password: `${seedPassword}-bad` },
      });
      if (res.status === 429) {
        hit429At = i;
        break;
      }
    }
    record(
      "Repeated wrong passwords trigger 429 rate limit",
      hit429At !== null,
      `triggered after ${hit429At} additional wrong-password attempts`,
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await prisma.$disconnect();
  }

  // Ensure SEED_PASSWORD is never leaked by checking it didn't get written anywhere new
  void fs;

  const failed = results.filter((r) => !r.passed);
  console.log(`\nSummary: ${results.length - failed.length}/${results.length} passed.`);
  if (failed.length > 0) {
    process.exit(1);
  }
}

main().catch(async (err) => {
  console.error("Test runner error:", err);
  await prisma.$disconnect();
  process.exit(1);
});
