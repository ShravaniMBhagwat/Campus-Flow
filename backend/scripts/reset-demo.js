import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { env } from "../src/config/env.js";
import { prisma } from "../src/lib/prisma.js";

const args = new Set(process.argv.slice(2));
const allowProduction = args.has("--allow-production");

function getDatabaseHost(connectionString) {
  try {
    return new URL(connectionString).hostname || "unknown";
  } catch {
    return "unknown";
  }
}

async function main() {
  if (env.NODE_ENV === "production" && !allowProduction) {
    console.error(
      "Refusing to reset demo data when NODE_ENV=production. Re-run with --allow-production only if this is intentional."
    );
    process.exitCode = 1;
    return;
  }

  const dbHost = getDatabaseHost(env.DATABASE_URL);
  if (dbHost === "unknown") {
    console.error("Could not parse database host from DATABASE_URL. Aborting.");
    process.exitCode = 1;
    return;
  }

  const [journeyCount, journeyStageCount, activityLogCount] = await Promise.all([
    prisma.journey.count(),
    prisma.journeyStage.count(),
    prisma.activityLog.count(),
  ]);

  console.log(`Target database HOST: ${dbHost}`);
  console.log("Records to be deleted:");
  console.log(`  - Journeys: ${journeyCount}`);
  console.log(`  - JourneyStages: ${journeyStageCount}`);
  console.log(`  - ActivityLogs: ${activityLogCount}`);
  console.log(
    "Also resets failedVerifyCount=0 and lockedUntil=null on AdmittedStudent rows, and restarts Journey.id at 1 (next Tracking ID: CF-<year>-0001)."
  );
  console.log(
    "Staff/Admin users, StaffStage, Stage, Department, AdmissionCategory, DocumentItem, CategoryDocument, Setting, StageLocation, and AdminAuditLog remain untouched."
  );

  const rl = readline.createInterface({ input, output });
  let answer = "";
  try {
    answer = (await rl.question(`Type "${dbHost}" to confirm reset: `)).trim();
  } finally {
    rl.close();
  }

  if (answer !== dbHost) {
    console.log("Host confirmation did not match. Reset cancelled; no changes were made.");
    process.exitCode = 1;
    return;
  }

  const result = await prisma.$transaction(async (tx) => {
    // Delete ActivityLog before Journey because ActivityLog.journey uses onDelete: Restrict.
    const deletedLogs = await tx.activityLog.deleteMany({});
    const deletedStages = await tx.journeyStage.deleteMany({});
    const deletedJourneys = await tx.journey.deleteMany({});
    const clearedStudents = await tx.admittedStudent.updateMany({
      data: {
        failedVerifyCount: 0,
        lockedUntil: null,
      },
    });

    // is_called=false ensures the next nextval() returns 1 -> CF-<year>-0001.
    await tx.$executeRaw`SELECT setval(pg_get_serial_sequence('"Journey"', 'id'), 1, false)`;

    return {
      deletedLogs: deletedLogs.count,
      deletedStages: deletedStages.count,
      deletedJourneys: deletedJourneys.count,
      clearedStudents: clearedStudents.count,
    };
  });

  console.log(
    `Reset complete on ${dbHost}: deleted ${result.deletedJourneys} journeys, ${result.deletedStages} journey stages, ${result.deletedLogs} activity logs; cleared locks/attempts on ${result.clearedStudents} student rows; Journey sequence reset to 1.`
  );
}

main()
  .catch((error) => {
    console.error("Reset failed:", error.name || "Error");
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
