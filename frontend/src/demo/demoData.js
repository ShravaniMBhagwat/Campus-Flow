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

      const email = `${firstName.toLowerCase()}.${lastName.toLowerCase()}${capCounter}@example.com`;
      const mobile = `+91 00000 ${String(capCounter).padStart(5, "0")}`;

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
        mobile,
        email,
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

export const DEMO_STAFF_MEMBERS = [
  { id: 1, stageId: 1, name: "Anil Joshi", email: "staff1@example.com" },
  { id: 2, stageId: 2, name: "Sunita Deshmukh", email: "staff2@example.com" },
  { id: 3, stageId: 3, name: "Prakash Kulkarni", email: "staff3@example.com" },
  { id: 4, stageId: 4, name: "Kavita Patil", email: "staff4@example.com" },
  { id: 5, stageId: 5, name: "Sandeep Shinde", email: "staff5@example.com" },
  { id: 6, stageId: 6, name: "Neha Gokhale", email: "staff6@example.com" },
  { id: 7, stageId: 7, name: "Ramesh More", email: "staff7@example.com" },
  { id: 8, stageId: 8, name: "Priya Chavan", email: "staff8@example.com" },
  { id: 9, stageId: 9, name: "Vikram Pawar", email: "staff9@example.com" },
  { id: 10, stageId: 10, name: "Meena Nair", email: "staff10@example.com" },
];

export function getStaffForStage(stageId) {
  return (
    DEMO_STAFF_MEMBERS.find((member) => member.stageId === stageId) ||
    DEMO_STAFF_MEMBERS[0]
  );
}

export function parseIstTimeToMinutes(timeLabel) {
  const match = /^(\d{1,2}):(\d{2})\s*(am|pm)$/i.exec(String(timeLabel || "").trim());
  if (!match) return 9 * 60;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const period = match[3].toLowerCase();
  if (period === "pm" && hour !== 12) hour += 12;
  if (period === "am" && hour === 12) hour = 0;
  return hour * 60 + minute;
}

export function getStageWaitingSince(student, stageId) {
  if (!student) return "—";
  if (stageId <= 1) {
    const startMin = 9 * 60 + 15 + (student.id % 45);
    return formatMinutesAsIstTime(startMin);
  }
  return student.completedAtByStage?.[stageId - 1] || "9:30 am";
}

const SEEDED_CORRECTIONS = [
  {
    targetCurrentStage: 5,
    correctStageId: 3,
    timeMinutes: 12 * 60 + 28,
    reason: "Provisional marksheet uploaded instead of original SSC certificate.",
  },
  {
    targetCurrentStage: 7,
    correctStageId: 5,
    timeMinutes: 13 * 60 + 0,
    reason: "ERP registration entry had misspelled parent name; returned for re-entry.",
  },
  {
    targetCurrentStage: 6,
    correctStageId: 4,
    timeMinutes: 12 * 60 + 56,
    reason: "Income certificate validity date needs re-verification at Scholarship desk.",
  },
];

/**
 * Clones initial DEMO_STUDENTS and generates consistent stage history logs
 * including deterministic seeded status corrections and category updates.
 */
export function createInitialDemoStore() {
  const students = DEMO_STUDENTS.map((st) => ({
    ...st,
    completedAtByStage: { ...st.completedAtByStage },
  }));

  const logs = [];
  let seq = 1;

  // 1. Original STAGE_COMPLETED entries for every completed stage of started students
  for (const st of students) {
    if (!st.hasStarted) continue;
    for (let stageId = 1; stageId <= st.completedStagesCount; stageId += 1) {
      const stageMeta = DEMO_STAGES[stageId - 1];
      const staff = getStaffForStage(stageId);
      const timeLabel = st.completedAtByStage[stageId] || "10:15 am";
      logs.push({
        id: `log-${seq}`,
        seq,
        eventId: `comp-${st.id}-${stageId}`,
        correctionEventId: null,
        studentId: st.id,
        trackingId: st.trackingId,
        studentName: st.name,
        stageId,
        stageName: stageMeta.fullName || stageMeta.name,
        action: "STAGE_COMPLETED",
        previousStatus: "PENDING",
        newStatus: "COMPLETED",
        performedBy: staff.name,
        performedById: staff.id,
        timestampLabel: timeLabel,
        sortMinutes: parseIstTimeToMinutes(timeLabel),
        reason: null,
      });
      seq += 1;
    }
  }

  // 2. Two seeded category confirmation logs on active Step 3 students
  const categoryTargets = students
    .filter((st) => st.hasStarted && st.status === "IN_PROGRESS" && st.currentStage === 3)
    .slice(0, 2);

  categoryTargets.forEach((st, idx) => {
    const prevCategory = st.category === "Dummy Category A" ? "Dummy Category B" : "Dummy Category A";
    const staff = getStaffForStage(3);
    const min = 12 * 60 + 46 + idx * 11;
    logs.push({
      id: `log-${seq}`,
      seq,
      eventId: `cat-${idx + 1}`,
      correctionEventId: null,
      studentId: st.id,
      trackingId: st.trackingId,
      studentName: st.name,
      stageId: 3,
      stageName: DEMO_STAGES[2].fullName || DEMO_STAGES[2].name,
      action: "CATEGORY_CHANGED",
      previousStatus: prevCategory,
      newStatus: st.category,
      performedBy: staff.name,
      performedById: staff.id,
      timestampLabel: formatMinutesAsIstTime(min),
      sortMinutes: min,
      reason: "Category verified against original certificate.",
    });
    seq += 1;
  });

  // 3. Apply 3 seeded status corrections: keep original completions, add separate audit entries
  // for the corrected stage (COMPLETED -> PENDING) and each locked later stage (COMPLETED -> LOCKED).
  const usedIds = new Set(categoryTargets.map((s) => s.id));
  SEEDED_CORRECTIONS.forEach((seed, idx) => {
    const st = students.find(
      (candidate) =>
        !usedIds.has(candidate.id) &&
        candidate.hasStarted &&
        candidate.status === "IN_PROGRESS" &&
        candidate.currentStage === seed.targetCurrentStage,
    );
    if (!st) return;
    usedIds.add(st.id);

    const staff = getStaffForStage(seed.correctStageId);
    const timeLabel = formatMinutesAsIstTime(seed.timeMinutes);
    const correctionEventId = `corr-seed-${idx + 1}`;
    const prevCompletedUpTo = st.completedStagesCount;

    // Entry for the corrected stage itself
    logs.push({
      id: `log-${seq}`,
      seq,
      eventId: `${correctionEventId}-s${seed.correctStageId}`,
      correctionEventId,
      studentId: st.id,
      trackingId: st.trackingId,
      studentName: st.name,
      stageId: seed.correctStageId,
      stageName:
        DEMO_STAGES[seed.correctStageId - 1].fullName ||
        DEMO_STAGES[seed.correctStageId - 1].name,
      action: "STAGE_RESET",
      previousStatus: "COMPLETED",
      newStatus: "PENDING",
      performedBy: staff.name,
      performedById: staff.id,
      timestampLabel: timeLabel,
      sortMinutes: seed.timeMinutes,
      reason: seed.reason,
    });
    seq += 1;

    // Separate audit entries for every previously completed later stage now locked
    for (let laterId = seed.correctStageId + 1; laterId <= prevCompletedUpTo; laterId += 1) {
      logs.push({
        id: `log-${seq}`,
        seq,
        eventId: `${correctionEventId}-s${laterId}`,
        correctionEventId,
        studentId: st.id,
        trackingId: st.trackingId,
        studentName: st.name,
        stageId: laterId,
        stageName: DEMO_STAGES[laterId - 1].fullName || DEMO_STAGES[laterId - 1].name,
        action: "STAGE_RESET",
        previousStatus: "COMPLETED",
        newStatus: "LOCKED",
        performedBy: staff.name,
        performedById: staff.id,
        timestampLabel: timeLabel,
        sortMinutes: seed.timeMinutes,
        reason: seed.reason,
      });
      seq += 1;
    }

    // Rewind student state so corrected stage is current and later stages are locked
    for (let clearId = seed.correctStageId; clearId <= 10; clearId += 1) {
      delete st.completedAtByStage[clearId];
    }
    st.currentStage = seed.correctStageId;
    st.status = "IN_PROGRESS";
    st.completedStagesCount = seed.correctStageId - 1;
    st.journeyCompletedAt = null;
  });

  // Sort chronological descending (latest activity first; break ties by seq descending)
  logs.sort((a, b) => b.sortMinutes - a.sortMinutes || b.seq - a.seq);

  return {
    students,
    logs,
    nextSeq: seq,
    nextCorrectionSeq: SEEDED_CORRECTIONS.length + 1,
    clockMinutes: 13 * 60 + 50,
  };
}

