import { ADMISSION_STAGES } from "../data/stages.js";

/**
 * Deterministic PRNG (Mulberry32) so demo data and screenshots are 100% repeatable.
 * Separated in src/demo/ so it can be deleted cleanly when real API integration arrives.
 */
function createSeededRng(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DEMO_COORDINATOR_PHONE = "+91 00000 00000";
export const DEMO_COORDINATOR_TEL = "tel:+910000000000";

export const DEMO_CATEGORIES = [
  "Dummy Category A",
  "Dummy Category B",
  "Dummy Category C",
  "Dummy Category D",
];

export const DEMO_ADMISSION_ROUNDS = [
  "CAP Round 1",
  "CAP Round 2",
  "CAP Round 3",
];

export const DEMO_DEPARTMENTS = [
  { id: 1, code: "CE", name: "Computer Engineering" },
  { id: 2, code: "IT", name: "Information Technology" },
  { id: 3, code: "AIDS", name: "Artificial Intelligence and Data Science" },
  { id: 4, code: "CSD", name: "Computer Science and Design" },
  { id: 5, code: "EXTC", name: "Electronics and Telecommunication Engineering" },
  { id: 6, code: "EE", name: "Electrical Engineering" },
  { id: 7, code: "MECH", name: "Mechanical Engineering" },
  { id: 8, code: "CIVIL", name: "Civil Engineering" },
  { id: 9, code: "CHEM", name: "Chemical Engineering" },
  { id: 10, code: "RA", name: "Robotics and Automation" },
];

export const DEMO_STAGE3_CHECKLIST = {
  category: "Dummy Category A",
  note: "Carry original documents along with two sets of self-attested photocopies.",
  items: [
    "CAP allotment letter",
    "MHT-CET scorecard",
    "SSC marksheet",
    "HSC marksheet",
    "Leaving certificate",
    "Passport-size photographs",
    "Aadhaar card copy",
    "Category-specific certificates (as applicable)",
  ],
};

const STAGE_DETAILS_MAP = {
  1: {
    floorCode: "G",
    locationLabel: "Ground Floor",
    isDepartmentSpecific: false,
    sampleDirection: "Go to the Ground Floor and find the Reception desk.",
    unconfirmedNote: "Directions to be confirmed for exact desk placement.",
  },
  2: {
    floorCode: "TBC",
    locationLabel: "To be confirmed",
    isDepartmentSpecific: false,
    sampleDirection:
      "Start from the Ground Floor entrance and follow campus signs toward Seat Acceptance / FC.",
    unconfirmedNote: "Floor and room directions to be confirmed.",
  },
  3: {
    floorCode: "DEPT",
    locationLabel: "Respective Department",
    isDepartmentSpecific: true,
    sampleDirection:
      "Take the middle staircase to your department area for document verification and submission.",
    unconfirmedNote: "Department floor and room directions to be confirmed.",
  },
  4: {
    floorCode: "3",
    locationLabel: "Third Floor",
    isDepartmentSpecific: false,
    sampleDirection:
      "Take the middle staircase to the Third Floor and visit the Scholarship Verification desk.",
    unconfirmedNote: "Desk directions on the Third Floor to be confirmed.",
  },
  5: {
    floorCode: "DEPT",
    locationLabel: "Respective Department",
    isDepartmentSpecific: true,
    sampleDirection:
      "Take the middle staircase to your department area for ERP Registration.",
    unconfirmedNote: "Department floor and lab directions to be confirmed.",
  },
  6: {
    floorCode: "3",
    locationLabel: "Admission Centre, Third Floor",
    isDepartmentSpecific: false,
    sampleDirection:
      "Take the middle staircase to the Admission Centre on the Third Floor for Photo, Signature & Thumb verification.",
    unconfirmedNote: "Inside-hall directions to be confirmed.",
  },
  7: {
    floorCode: "3",
    locationLabel: "Admission Centre, Third Floor",
    isDepartmentSpecific: false,
    sampleDirection:
      "Go to the Admission Centre on the Third Floor for Fees Payment verification.",
    unconfirmedNote: "Desk sequence details to be confirmed.",
  },
  8: {
    floorCode: "3",
    locationLabel: "Admission Centre, Third Floor",
    isDepartmentSpecific: false,
    sampleDirection:
      "Stay in the Admission Centre on the Third Floor for DTE Confirmation.",
    unconfirmedNote: "Desk directions to be confirmed.",
  },
  9: {
    floorCode: "3",
    locationLabel: "Admission Centre, Third Floor",
    isDepartmentSpecific: false,
    sampleDirection:
      "Continue in the Admission Centre on the Third Floor for Academic Bank of Credits.",
    unconfirmedNote: "Desk directions to be confirmed.",
  },
  10: {
    floorCode: "3",
    locationLabel: "Admission Centre, Third Floor",
    isDepartmentSpecific: false,
    sampleDirection:
      "Go to the final desk in the Admission Centre on the Third Floor to collect your Institute ID Card.",
    unconfirmedNote: "Collection desk details to be confirmed.",
  },
};

export const DEMO_STAGES = ADMISSION_STAGES.map((stage) => ({
  ...stage,
  ...STAGE_DETAILS_MAP[stage.id],
}));

const FIRST_NAMES = [
  "Aarav",
  "Ananya",
  "Aditya",
  "Bhavya",
  "Chirag",
  "Devika",
  "Eshan",
  "Gauri",
  "Harsh",
  "Ishita",
  "Jayesh",
  "Kavya",
  "Manav",
  "Nandini",
  "Omkar",
  "Pranav",
  "Rhea",
  "Rohan",
  "Saanvi",
  "Tanvi",
  "Uday",
  "Vaishnavi",
  "Yash",
  "Zoya",
];

const LAST_NAMES = [
  "Patil",
  "Kulkarni",
  "Deshmukh",
  "Joshi",
  "Sharma",
  "Nair",
  "Kadam",
  "Pawar",
  "Shinde",
  "Rao",
  "Iyer",
  "Verma",
  "Bhosale",
  "Sawant",
  "Gokhale",
  "Chavan",
  "Mane",
  "Gupta",
  "Menon",
  "More",
];

/**
 * Weighted non-uniform outcomes for the ~600 started students so bottlenecks
 * (e.g. Original Documents, Photo/Signature/Thumb, Fees Payment) feel realistic.
 */
const STARTED_OUTCOME_WEIGHTS = [
  { key: "STAGE_1", stage: 1, status: "IN_PROGRESS", weight: 52 },
  { key: "STAGE_2", stage: 2, status: "IN_PROGRESS", weight: 46 },
  { key: "STAGE_3", stage: 3, status: "IN_PROGRESS", weight: 92 },
  { key: "STAGE_4", stage: 4, status: "IN_PROGRESS", weight: 54 },
  { key: "STAGE_5", stage: 5, status: "IN_PROGRESS", weight: 44 },
  { key: "STAGE_6", stage: 6, status: "IN_PROGRESS", weight: 68 },
  { key: "STAGE_7", stage: 7, status: "IN_PROGRESS", weight: 64 },
  { key: "STAGE_8", stage: 8, status: "IN_PROGRESS", weight: 36 },
  { key: "STAGE_9", stage: 9, status: "IN_PROGRESS", weight: 28 },
  { key: "STAGE_10", stage: 10, status: "IN_PROGRESS", weight: 22 },
  { key: "COMPLETED", stage: 10, status: "COMPLETED", weight: 94 },
];

const TOTAL_WEIGHT = STARTED_OUTCOME_WEIGHTS.reduce(
  (sum, item) => sum + item.weight,
  0,
);

function pickWeightedOutcome(rng) {
  let cursor = rng() * TOTAL_WEIGHT;
  for (const item of STARTED_OUTCOME_WEIGHTS) {
    cursor -= item.weight;
    if (cursor <= 0) return item;
  }
  return STARTED_OUTCOME_WEIGHTS[STARTED_OUTCOME_WEIGHTS.length - 1];
}

export function formatMinutesAsIstTime(totalMinutes) {
  const clamped = Math.max(9 * 60, Math.min(18 * 60 + 45, totalMinutes));
  const hour24 = Math.floor(clamped / 60);
  const minute = clamped % 60;
  const suffix = hour24 >= 12 ? "pm" : "am";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minute).padStart(2, "0")} ${suffix}`;
}

function generateCompletionTimes(rng, completedCount) {
  const times = {};
  if (completedCount <= 0) return times;

  // Deterministic start between 9:25 am and 10:35 am, advancing realistically per desk
  let minuteCursor = 9 * 60 + 25 + Math.floor(rng() * 70);
  for (let stageId = 1; stageId <= completedCount; stageId += 1) {
    const gap = stageId === 3 || stageId === 7 ? 14 + Math.floor(rng() * 14) : 7 + Math.floor(rng() * 11);
    minuteCursor += gap;
    times[stageId] = formatMinutesAsIstTime(minuteCursor);
  }
  return times;
}

function generateDemoStudents() {
  const rng = createSeededRng(20260415);
  const students = [];
  let capCounter = 1;
  let trackingCounter = 1;

  for (const dept of DEMO_DEPARTMENTS) {
    for (let i = 0; i < 120; i += 1) {
      const capNumber = `TEST${String(capCounter).padStart(6, "0")}`;
      const firstName = FIRST_NAMES[Math.floor(rng() * FIRST_NAMES.length)];
      const lastName = LAST_NAMES[Math.floor(rng() * LAST_NAMES.length)];
      const name = `${firstName} ${lastName}`;
      const category =
        DEMO_CATEGORIES[Math.floor(rng() * DEMO_CATEGORIES.length)];
      const admissionRound =
        DEMO_ADMISSION_ROUNDS[Math.floor(rng() * DEMO_ADMISSION_ROUNDS.length)];

      // Roughly half (~600 of 1,200) have started their admission journey
      const hasStarted = rng() < 0.505;
      let trackingId = null;
      let status = "NOT_STARTED";
      let currentStage = null;
      let completedStagesCount = 0;
      let completedAtByStage = {};
      let journeyCompletedAt = null;

      if (hasStarted) {
        trackingId = `CF-2026-${String(trackingCounter).padStart(4, "0")}`;
        trackingCounter += 1;

        const outcome = pickWeightedOutcome(rng);
        status = outcome.status;
        currentStage = outcome.stage;
        completedStagesCount =
          outcome.status === "COMPLETED" ? 10 : Math.max(0, outcome.stage - 1);
        completedAtByStage = generateCompletionTimes(rng, completedStagesCount);
        if (outcome.status === "COMPLETED") {
          journeyCompletedAt = completedAtByStage[10];
        }
      }

      students.push({
        id: capCounter,
        capNumber,
        trackingId,
        name,
        course: "B.Tech",
        departmentId: dept.id,
        departmentCode: dept.code,
        departmentName: dept.name,
        category,
        admissionRound,
        phone: DEMO_COORDINATOR_PHONE,
        hasStarted,
        status,
        currentStage,
        completedStagesCount,
        completedAtByStage,
        journeyCompletedAt,
      });

      capCounter += 1;
    }
  }

  return students;
}

export const DEMO_STUDENTS = generateDemoStudents();

/**
 * Derives every summary count directly from DEMO_STUDENTS so totals always match.
 */
export function getDemoSummary(students = DEMO_STUDENTS) {
  const departmentCounts = Object.fromEntries(
    DEMO_DEPARTMENTS.map((dept) => [dept.id, 0]),
  );
  const stageCounts = Object.fromEntries(
    DEMO_STAGES.map((stage) => [stage.id, 0]),
  );

  let startedCount = 0;
  let inProgressCount = 0;
  let completedCount = 0;
  let notStartedCount = 0;

  for (const student of students) {
    departmentCounts[student.departmentId] =
      (departmentCounts[student.departmentId] || 0) + 1;

    if (!student.hasStarted) {
      notStartedCount += 1;
      continue;
    }

    startedCount += 1;
    if (student.status === "COMPLETED") {
      completedCount += 1;
    } else {
      inProgressCount += 1;
      if (student.currentStage >= 1 && student.currentStage <= 10) {
        stageCounts[student.currentStage] += 1;
      }
    }
  }

  return {
    totalStudents: students.length,
    startedCount,
    inProgressCount,
    completedCount,
    notStartedCount,
    departmentCounts,
    stageCounts,
  };
}

/**
 * Returns stage directions tailored to the student's department without inventing
 * room or corridor numbers.
 */
export function getStageDirection(stage, departmentName) {
  if (!stage) return "";
  if (stage.id === 3) {
    return `Take the middle staircase to the ${departmentName} department area for document verification and submission.`;
  }
  if (stage.id === 5) {
    return `Take the middle staircase to the ${departmentName} department area for ERP Registration.`;
  }
  return stage.sampleDirection;
}

export function getStageFloorLabel(stage, departmentName) {
  if (!stage) return "";
  if (stage.isDepartmentSpecific) {
    return `${departmentName} Department`;
  }
  return stage.locationLabel;
}

/**
 * Fixed Computer Engineering sample student used as the baseline in /preview/student
 * so preview scenarios stay consistent and deterministic.
 */
export const PREVIEW_SAMPLE_STUDENT = (() => {
  const match = DEMO_STUDENTS.find(
    (s) =>
      s.departmentName === "Computer Engineering" &&
      s.category === "Dummy Category A" &&
      s.hasStarted,
  );
  const base = match || DEMO_STUDENTS[0];
  return {
    ...base,
    name: "Aarav Kulkarni",
    course: "B.Tech",
    departmentName: "Computer Engineering",
    category: "Dummy Category A",
    trackingId: base.trackingId || "CF-2026-0004",
    completedAtByStage: {
      1: "10:12 am",
      2: "10:28 am",
      3: "10:54 am",
      4: "11:18 am",
      5: "11:32 am",
      6: "11:51 am",
      7: "12:14 pm",
      8: "12:30 pm",
      9: "12:44 pm",
      10: "12:58 pm",
    },
  };
})();

/**
 * Builds the full 10-stage timeline for a given active step (1..10) or completed state.
 */
export function buildStudentJourney(
  student = PREVIEW_SAMPLE_STUDENT,
  { currentStage = 4, completed = false, extraTimestamps = {} } = {},
) {
  const timestamps = {
    ...student.completedAtByStage,
    ...extraTimestamps,
  };

  const stages = DEMO_STAGES.map((stage) => {
    const status = completed
      ? "done"
      : stage.id < currentStage
        ? "done"
        : stage.id === currentStage
          ? "current"
          : "locked";

    let sublabel = "";
    if (status === "done") {
      sublabel = `Completed at ${timestamps[stage.id] || "11:42 am"}`;
    } else if (status === "current") {
      sublabel = "Waiting for staff confirmation";
    } else {
      sublabel = `Unlocks after Step ${stage.id - 1}`;
    }

    return {
      ...stage,
      status,
      sublabel,
      floorDisplay: getStageFloorLabel(stage, student.departmentName),
      directionText: getStageDirection(stage, student.departmentName),
      checklist: stage.id === 3 ? DEMO_STAGE3_CHECKLIST : null,
    };
  });

  return {
    student,
    completed,
    currentStageNumber: completed ? 10 : currentStage,
    currentStageObj: completed
      ? null
      : stages.find((s) => s.id === currentStage) || stages[0],
    stages,
  };
}
