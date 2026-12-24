import "../src/config/env.js";
import { prisma } from "../src/lib/prisma.js";
import { buildDummyStudentFields } from "../prisma/dummyStudentFields.js";

const isApply = process.argv.includes("--apply");
const CAP_RANGE_RE = /^TEST(\d{6})$/;

function isBlank(value) {
  return value === null || value === undefined || String(value).trim() === "";
}

async function main() {
  const dbHost = new URL(process.env.DATABASE_URL).host;

  const [candidates, existingMerits] = await Promise.all([
    prisma.admittedStudent.findMany({
      where: {
        capNumber: { gte: "TEST000001", lte: "TEST001200" },
      },
      orderBy: { capNumber: "asc" },
      select: {
        id: true,
        capNumber: true,
        meritNo: true,
        meritPercent: true,
        gender: true,
        admissionCategory: true,
        technical: true,
        deptCode: true,
        admissionRound: true,
        department: { select: { name: true, code: true } },
        category: { select: { name: true } },
      },
    }),
    prisma.admittedStudent.findMany({
      where: { meritNo: { not: null } },
      select: { meritNo: true },
    }),
  ]);

  const usedMeritNos = new Set(existingMerits.map((row) => row.meritNo));
  const fieldCounts = {
    meritNo: 0,
    meritPercent: 0,
    gender: 0,
    admissionCategory: 0,
    technical: 0,
    deptCode: 0,
    admissionRound: 0,
  };
  const updates = [];

  for (const student of candidates) {
    const match = CAP_RANGE_RE.exec(student.capNumber);
    if (!match) continue;
    const counter = Number(match[1]);
    if (counter < 1 || counter > 1200) continue;

    const existingGender =
      student.gender === "M" || student.gender === "F" ? student.gender : null;
    const generated = buildDummyStudentFields({
      counter,
      categoryName: student.category?.name || "Open",
      department: student.department,
      genderOverride: existingGender,
      usedMeritNos,
    });

    const data = {};
    if (student.meritNo === null) {
      data.meritNo = generated.meritNo;
      fieldCounts.meritNo += 1;
    }
    if (student.meritPercent === null) {
      data.meritPercent = generated.meritPercent;
      fieldCounts.meritPercent += 1;
    }
    if (isBlank(student.gender)) {
      data.gender = generated.gender;
      fieldCounts.gender += 1;
    }
    if (isBlank(student.admissionCategory)) {
      data.admissionCategory = generated.admissionCategory;
      fieldCounts.admissionCategory += 1;
    }
    if (isBlank(student.technical)) {
      data.technical = generated.technical;
      fieldCounts.technical += 1;
    }
    if (isBlank(student.deptCode)) {
      data.deptCode = generated.deptCode;
      fieldCounts.deptCode += 1;
    }
    if (
      isBlank(student.admissionRound) ||
      /^Dummy Round/i.test(String(student.admissionRound).trim())
    ) {
      data.admissionRound = generated.admissionRound;
      fieldCounts.admissionRound += 1;
    }

    if (Object.keys(data).length > 0) {
      updates.push({ id: student.id, data });
    }
  }

  console.log(`Target database host: ${dbHost}`);
  console.log(`Mode: ${isApply ? "APPLY" : "DRY RUN (no database writes)"}`);
  console.log(`Dummy students matched (TEST000001-TEST001200): ${candidates.length}`);
  console.log(`Students needing updates: ${updates.length}`);
  console.log(`Fields to update: ${JSON.stringify(fieldCounts)}`);

  if (!isApply) {
    console.log("Dry run complete. Re-run with --apply after approval to write updates.");
    return;
  }

  if (updates.length === 0) {
    console.log("Nothing to update.");
    return;
  }

  const bulkRows = updates.map(({ id, data }) => ({
    id,
    meritNo: data.meritNo ?? null,
    meritPercent: data.meritPercent ?? null,
    gender: data.gender ?? null,
    admissionCategory: data.admissionCategory ?? null,
    technical: data.technical ?? null,
    deptCode: data.deptCode ?? null,
    admissionRound: data.admissionRound ?? null,
  }));

  await prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`
        UPDATE "AdmittedStudent" AS s
        SET
          "meritNo" = COALESCE(v."meritNo", s."meritNo"),
          "meritPercent" = COALESCE(v."meritPercent", s."meritPercent"),
          gender = COALESCE(v.gender, s.gender),
          "admissionCategory" = COALESCE(v."admissionCategory", s."admissionCategory"),
          technical = COALESCE(v.technical, s.technical),
          "deptCode" = COALESCE(v."deptCode", s."deptCode"),
          "admissionRound" = COALESCE(v."admissionRound", s."admissionRound")
        FROM jsonb_to_recordset(${JSON.stringify(bulkRows)}::jsonb) AS v(
          id int,
          "meritNo" int,
          "meritPercent" numeric(6,2),
          gender text,
          "admissionCategory" text,
          technical text,
          "deptCode" text,
          "admissionRound" text
        )
        WHERE s.id = v.id
      `;
    },
    { maxWait: 10000, timeout: 45000 },
  );

  const postCheck = await prisma.admittedStudent.aggregate({
    where: { capNumber: { gte: "TEST000001", lte: "TEST001200" } },
    _count: {
      id: true,
      meritNo: true,
      meritPercent: true,
      gender: true,
      admissionCategory: true,
      technical: true,
      deptCode: true,
    },
  });
  console.log(`Applied updates to ${updates.length} students.`);
  console.log(`Post-backfill filled counts: ${JSON.stringify(postCheck._count)}`);
}

main()
  .catch((err) => {
    console.error("Backfill failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
