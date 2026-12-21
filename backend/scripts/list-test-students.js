import { env } from "../src/config/env.js";
import { prisma } from "../src/lib/prisma.js";

if (env.NODE_ENV === "production") {
  console.error("Refusing to run list-test-students.js when NODE_ENV=production.");
  process.exit(1);
}

try {
  const students = await prisma.admittedStudent.findMany({
    where: { capNumber: { startsWith: "TEST" } },
    orderBy: { id: "asc" },
    take: 5,
    select: {
      capNumber: true,
      name: true,
      mobile: true,
      department: { select: { name: true } },
    },
  });

  console.log("Sample dummy students for manual entry testing (dev only):");
  for (const s of students) {
    const last4 = String(s.mobile || "").replace(/\D/g, "").slice(-4);
    console.log(
      `  CAP=${s.capNumber} | mobileLast4=${last4} | ${s.name} (${s.department.name})`,
    );
  }
} finally {
  await prisma.$disconnect();
}
