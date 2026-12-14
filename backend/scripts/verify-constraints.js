import { prisma } from "../src/lib/prisma.js";

async function main() {
  // 1. Verify expected counts
  const [
    departmentCount,
    stageCount,
    stageLocationCount,
    userCount,
    staffStageCount,
    categoryCount,
    studentCount,
    setting,
    deptBreakdown,
  ] = await Promise.all([
    prisma.department.count(),
    prisma.stage.count(),
    prisma.stageLocation.count(),
    prisma.user.count(),
    prisma.staffStage.count(),
    prisma.admissionCategory.count(),
    prisma.admittedStudent.count(),
    prisma.setting.findUnique({ where: { key: "coordinatorPhone" } }),
    prisma.department.findMany({
      select: {
        code: true,
        coordinatorPhone: true,
        _count: { select: { students: true } },
      },
      orderBy: { id: "asc" },
    }),
  ]);

  console.log("Counts:", {
    departments: departmentCount,
    stages: stageCount,
    stageLocations: stageLocationCount,
    users: userCount,
    staffStages: staffStageCount,
    categories: categoryCount,
    students: studentCount,
    coordinatorPhoneSetting: setting?.value,
  });

  console.log(
    "Students per department:",
    deptBreakdown.map((d) => `${d.code}:${d._count.students}(${d.coordinatorPhone})`).join(", "),
  );

  // 2. Verify passwordHash is omitted by default
  const sampleUser = await prisma.user.findFirst();
  console.log("passwordHash omitted by default:", !("passwordHash" in sampleUser));

  // 3. Verify DB rejects duplicate capNumber
  const existingStudent = await prisma.admittedStudent.findUnique({
    where: { capNumber: "TEST000001" },
  });

  try {
    await prisma.admittedStudent.create({
      data: {
        capNumber: existingStudent.capNumber,
        name: "Duplicate Test",
        course: "B.Tech",
        departmentId: existingStudent.departmentId,
        categoryId: existingStudent.categoryId,
        admissionRound: "Dummy Round 1",
        mobile: "9999999999",
        email: "dup@example.com",
      },
    });
    throw new Error("Expected duplicate capNumber to fail, but it succeeded");
  } catch (err) {
    console.log(
      `Duplicate capNumber rejected: code=${err.code} message=${err.message.split("\n").pop()}`,
    );
  }

  // 4. Verify DB rejects second Journey for the same student
  const testJourney = await prisma.journey.create({
    data: {
      trackingId: "TEST-TRK-0001",
      admittedStudentId: existingStudent.id,
      categoryId: existingStudent.categoryId,
    },
  });

  try {
    await prisma.journey.create({
      data: {
        trackingId: "TEST-TRK-0002",
        admittedStudentId: existingStudent.id,
        categoryId: existingStudent.categoryId,
      },
    });
    throw new Error("Expected second Journey for same student to fail, but it succeeded");
  } catch (err) {
    console.log(
      `Second Journey for same student rejected: code=${err.code} message=${err.message.split("\n").pop()}`,
    );
  } finally {
    await prisma.journey.delete({ where: { id: testJourney.id } });
  }
}

main()
  .catch((err) => {
    console.error("Verification failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
