import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";

if (!process.env.DATABASE_URL) {
  console.error("Error: DATABASE_URL is required in backend/.env");
  process.exit(1);
}

const seedPassword = process.env.SEED_PASSWORD;
if (!seedPassword || seedPassword === "replace-with-local-seed-password") {
  console.error(
    "Error: Set a real local SEED_PASSWORD in backend/.env before running the seed.",
  );
  process.exit(1);
}

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({ adapter });

const DEPARTMENTS = [
  { name: "Computer Engineering", code: "COMP" },
  { name: "Information Technology", code: "IT" },
  { name: "Artificial Intelligence and Data Science", code: "AIDS" },
  { name: "Computer Science and Design", code: "CSD" },
  { name: "Electronics and Telecommunication Engineering", code: "EXTC" },
  { name: "Electrical Engineering", code: "ELEC" },
  { name: "Mechanical Engineering", code: "MECH" },
  { name: "Civil Engineering", code: "CIVIL" },
  { name: "Chemical Engineering", code: "CHEM" },
  { name: "Robotics and Automation", code: "ROBO" },
];

const STAGES = [
  {
    order: 1,
    name: "Reception",
    defaultLocation: "Ground Floor",
    instructions: "To be confirmed",
    isDepartmentSpecific: false,
  },
  {
    order: 2,
    name: "Seat Acceptance / FC",
    defaultLocation: "To be confirmed",
    instructions: "To be confirmed",
    isDepartmentSpecific: false,
  },
  {
    order: 3,
    name: "Original Documents Verification & Submission",
    defaultLocation: null,
    instructions: "To be confirmed",
    isDepartmentSpecific: true,
  },
  {
    order: 4,
    name: "Scholarship Verification",
    defaultLocation: "Third Floor",
    instructions: "To be confirmed",
    isDepartmentSpecific: false,
  },
  {
    order: 5,
    name: "ERP Registration",
    defaultLocation: null,
    instructions: "To be confirmed",
    isDepartmentSpecific: true,
  },
  {
    order: 6,
    name: "Photo, Signature & Thumb Verification",
    defaultLocation: "Admission Centre, Third Floor",
    instructions: "To be confirmed",
    isDepartmentSpecific: false,
  },
  {
    order: 7,
    name: "Fees Payment",
    defaultLocation: "Admission Centre, Third Floor",
    instructions: "To be confirmed",
    isDepartmentSpecific: false,
  },
  {
    order: 8,
    name: "DTE Confirmation",
    defaultLocation: "Admission Centre, Third Floor",
    instructions: "To be confirmed",
    isDepartmentSpecific: false,
  },
  {
    order: 9,
    name: "Academic Bank of Credits",
    defaultLocation: "Admission Centre, Third Floor",
    instructions: "To be confirmed",
    isDepartmentSpecific: false,
  },
  {
    order: 10,
    name: "Institute ID Card",
    defaultLocation: "Admission Centre, Third Floor",
    instructions: "To be confirmed",
    isDepartmentSpecific: false,
  },
];

const CATEGORIES = [
  "Dummy Category A",
  "Dummy Category B",
  "Dummy Category C",
  "Dummy Category D",
];

const FIRST_NAMES = [
  "Aarav",
  "Vivaan",
  "Aditya",
  "Vihaan",
  "Arjun",
  "Sai",
  "Reyansh",
  "Ayaan",
  "Krishna",
  "Ishaan",
  "Ananya",
  "Diya",
  "Saanvi",
  "Aadhya",
  "Kiara",
  "Pari",
  "Myra",
  "Ira",
  "Riya",
  "Kavya",
];

const LAST_NAMES = [
  "Sharma",
  "Patel",
  "Kulkarni",
  "Deshmukh",
  "Joshi",
  "Verma",
  "Singh",
  "Nair",
  "Reddy",
  "Gupta",
  "Mehta",
  "Iyer",
];

const ROUNDS = ["Dummy Round 1", "Dummy Round 2", "Dummy Round 3"];

async function main() {
  const passwordHash = await bcrypt.hash(seedPassword, 10);

  // 1. Departments
  const departments = [];
  for (const dept of DEPARTMENTS) {
    const saved = await prisma.department.upsert({
      where: { code: dept.code },
      update: {
        name: dept.name,
        coordinatorPhone: "To be confirmed",
      },
      create: {
        name: dept.name,
        code: dept.code,
        coordinatorPhone: "To be confirmed",
      },
    });
    departments.push(saved);
  }

  // 2. Stages
  const stages = [];
  for (const stage of STAGES) {
    const saved = await prisma.stage.upsert({
      where: { order: stage.order },
      update: {
        name: stage.name,
        defaultLocation: stage.defaultLocation,
        instructions: stage.instructions,
        isDepartmentSpecific: stage.isDepartmentSpecific,
      },
      create: stage,
    });
    stages.push(saved);
  }

  // 3. StageLocations for department-specific stages (3 and 5)
  const deptSpecificStages = stages.filter((s) => s.isDepartmentSpecific);
  for (const stage of deptSpecificStages) {
    for (const dept of departments) {
      await prisma.stageLocation.upsert({
        where: {
          stageId_departmentId: {
            stageId: stage.id,
            departmentId: dept.id,
          },
        },
        update: { text: "To be confirmed" },
        create: {
          stageId: stage.id,
          departmentId: dept.id,
          text: "To be confirmed",
        },
      });
    }
  }

  // 4. Global fallback Setting
  await prisma.setting.upsert({
    where: { key: "coordinatorPhone" },
    update: { value: "To be confirmed" },
    create: { key: "coordinatorPhone", value: "To be confirmed" },
  });

  // 5. Users: 1 ADMIN + 10 STAFF (one per stage)
  await prisma.user.upsert({
    where: { email: "admin@example.com" },
    update: {
      name: "Dummy Admin",
      passwordHash,
      role: "ADMIN",
      departmentId: null,
      isActive: true,
    },
    create: {
      name: "Dummy Admin",
      email: "admin@example.com",
      passwordHash,
      role: "ADMIN",
      departmentId: null,
      isActive: true,
    },
  });

  for (const stage of stages) {
    const staffUser = await prisma.user.upsert({
      where: { email: `staff${stage.order}@example.com` },
      update: {
        name: `Dummy Staff Stage ${stage.order}`,
        passwordHash,
        role: "STAFF",
        departmentId: null,
        isActive: true,
      },
      create: {
        name: `Dummy Staff Stage ${stage.order}`,
        email: `staff${stage.order}@example.com`,
        passwordHash,
        role: "STAFF",
        departmentId: null,
        isActive: true,
      },
    });

    await prisma.staffStage.upsert({
      where: {
        userId_stageId: {
          userId: staffUser.id,
          stageId: stage.id,
        },
      },
      update: {},
      create: {
        userId: staffUser.id,
        stageId: stage.id,
      },
    });
  }

  // 6. Admission categories
  const categories = [];
  for (const name of CATEGORIES) {
    const saved = await prisma.admissionCategory.upsert({
      where: { name },
      update: {},
      create: { name },
    });
    categories.push(saved);
  }

  // 7. 1,200 dummy students (120 per department)
  const students = [];
  let counter = 1;
  for (const dept of departments) {
    for (let i = 0; i < 120; i++) {
      const capNumber = `TEST${String(counter).padStart(6, "0")}`;
      const firstName = FIRST_NAMES[(counter - 1) % FIRST_NAMES.length];
      const lastName =
        LAST_NAMES[Math.floor((counter - 1) / FIRST_NAMES.length) % LAST_NAMES.length];
      const category = categories[(counter - 1) % categories.length];
      const admissionRound = ROUNDS[(counter - 1) % ROUNDS.length];

      students.push({
        capNumber,
        name: `${firstName} ${lastName} ${counter}`,
        course: "B.Tech",
        departmentId: dept.id,
        categoryId: category.id,
        admissionRound,
        mobile: `900000${String(counter).padStart(4, "0")}`,
        email: `student${String(counter).padStart(4, "0")}@example.com`,
      });
      counter += 1;
    }
  }

  await prisma.admittedStudent.createMany({
    data: students,
    skipDuplicates: true,
  });

  console.log("Seed completed successfully.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
