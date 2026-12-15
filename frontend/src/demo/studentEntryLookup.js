import { DEMO_STUDENTS } from "./demoData.js";

export function normalizeCapNumber(rawValue) {
  return String(rawValue || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
}

export function normalizeLastFour(rawValue) {
  return String(rawValue || "").trim();
}

export function validateStudentEntry(capNumber, lastFour) {
  const normalizedCap = normalizeCapNumber(capNumber);
  const normalizedLastFour = normalizeLastFour(lastFour);
  const errors = {};

  // The real CAP format is not yet confirmed, so these checks stay deliberately loose.
  if (!normalizedCap) {
    errors.capNumber = "Enter your CAP Admission Number.";
  } else if (
    !/^[A-Z0-9]+$/i.test(normalizedCap) ||
    normalizedCap.length < 6 ||
    normalizedCap.length > 20
  ) {
    errors.capNumber =
      "Use 6 to 20 letters and numbers for your CAP Admission Number.";
  }

  if (!normalizedLastFour) {
    errors.lastFour = "Enter the last 4 digits of your mobile number.";
  } else if (!/^\d{4}$/.test(normalizedLastFour)) {
    errors.lastFour = "Enter exactly 4 numerals.";
  }

  return { normalizedCap, normalizedLastFour, errors };
}

export function findDemoStudentByEntry(capNumber, lastFour) {
  const normalizedCap = normalizeCapNumber(capNumber);
  const normalizedLastFour = normalizeLastFour(lastFour);

  return (
    DEMO_STUDENTS.find((student) => {
      if (!student.hasStarted) return false;
      if (normalizeCapNumber(student.capNumber) !== normalizedCap) return false;
      const mobileDigits = String(student.mobile || "").replace(/\D/g, "");
      return mobileDigits.slice(-4) === normalizedLastFour;
    }) || null
  );
}

export function scenarioForDemoStudent(student) {
  if (!student) return null;
  if (student.status === "COMPLETED" || student.completedStagesCount >= 10) {
    return "completed";
  }
  if (student.currentStage >= 1 && student.currentStage <= 10) {
    return `step${student.currentStage}`;
  }
  return "step1";
}

export function getTestEntries() {
  return DEMO_STUDENTS.filter((student) => student.hasStarted)
    .slice(0, 5)
    .map((student) => ({
      capNumber: student.capNumber,
      lastFour: String(student.mobile).replace(/\D/g, "").slice(-4),
    }));
}

// Convenience-only demo lookup. Real validation, record matching, lockout,
// and rate limiting must be implemented by the backend before production use.
export async function lookupStudentEntry(
  capNumber,
  lastFour,
  { forcedOutcome = "normal", delayMs = 550 } = {},
) {
  await new Promise((resolve) => setTimeout(resolve, delayMs));

  if (forcedOutcome === "network") {
    return { ok: false, outcome: "network" };
  }
  if (forcedOutcome === "locked") {
    return { ok: false, outcome: "locked" };
  }

  const student = findDemoStudentByEntry(capNumber, lastFour);
  if (!student) {
    return { ok: false, outcome: "mismatch" };
  }

  return {
    ok: true,
    outcome: "success",
    student,
    scenario: scenarioForDemoStudent(student),
  };
}
