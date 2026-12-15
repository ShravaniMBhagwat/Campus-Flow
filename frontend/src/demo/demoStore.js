import {
  createInitialDemoStore,
  DEMO_STAGES,
  formatMinutesAsIstTime,
  getStaffForStage,
} from "./demoData.js";

/**
 * In-memory reactive store backing the dev-only /preview/staff and /preview/admin
 * screens so actions performed in the Staff Queue immediately reflect in the
 * Admin Overview within the same browser session.
 *
 * Delete the src/demo/ directory once API-backed hooks replace these adapters.
 */
let state = createInitialDemoStore();
const listeners = new Set();

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeDemoStore(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getDemoStoreSnapshot() {
  return state;
}

export function resetDemoStore() {
  state = createInitialDemoStore();
  emitChange();
}

export function completeStudentStageInStore(studentId, stageId) {
  const idx = state.students.findIndex((s) => s.id === studentId);
  if (idx === -1) return null;

  const target = state.students[idx];
  // Business rule: only the student's current active stage can be marked complete.
  if (
    !target.hasStarted ||
    target.status !== "IN_PROGRESS" ||
    target.currentStage !== stageId
  ) {
    return null;
  }

  const nextClock = state.clockMinutes + 2;
  const timeLabel = formatMinutesAsIstTime(nextClock);
  const staff = getStaffForStage(stageId);
  const stageMeta = DEMO_STAGES[stageId - 1];
  const seq = state.nextSeq;

  const updatedStudent = {
    ...target,
    completedAtByStage: {
      ...target.completedAtByStage,
      [stageId]: timeLabel,
    },
    completedStagesCount: stageId,
    currentStage: stageId >= 10 ? 10 : stageId + 1,
    status: stageId >= 10 ? "COMPLETED" : "IN_PROGRESS",
    journeyCompletedAt: stageId >= 10 ? timeLabel : null,
  };

  const nextStudents = [...state.students];
  nextStudents[idx] = updatedStudent;

  const newLog = {
    id: `log-${seq}`,
    seq,
    eventId: `comp-live-${seq}`,
    correctionEventId: null,
    studentId: target.id,
    trackingId: target.trackingId,
    studentName: target.name,
    stageId,
    stageName: stageMeta.fullName || stageMeta.name,
    action: "STAGE_COMPLETED",
    previousStatus: "PENDING",
    newStatus: "COMPLETED",
    performedBy: staff.name,
    performedById: staff.id,
    timestampLabel: timeLabel,
    sortMinutes: nextClock,
    reason: null,
  };

  state = {
    ...state,
    students: nextStudents,
    logs: [newLog, ...state.logs],
    nextSeq: seq + 1,
    clockMinutes: nextClock,
  };
  emitChange();
  return { student: updatedStudent, log: newLog };
}

export function correctStudentStageInStore(studentId, stageId, rawReason) {
  const reason = String(rawReason || "").trim();
  if (reason.length < 10) return null;

  const idx = state.students.findIndex((s) => s.id === studentId);
  if (idx === -1) return null;

  const target = state.students[idx];
  const hasCompletedStage =
    target.hasStarted &&
    (target.status === "COMPLETED" || target.completedStagesCount >= stageId);
  if (!hasCompletedStage) return null;

  const prevCompletedCount = target.completedStagesCount;
  const nextClock = state.clockMinutes + 2;
  const timeLabel = formatMinutesAsIstTime(nextClock);
  const staff = getStaffForStage(stageId);
  const correctionEventId = `corr-live-${state.nextCorrectionSeq}`;

  let seq = state.nextSeq;
  const createdEntries = [];

  // Separate audit entry for every later completed stage now locked (descending stage order)
  for (let laterId = prevCompletedCount; laterId >= stageId + 1; laterId -= 1) {
    createdEntries.push({
      id: `log-${seq}`,
      seq,
      eventId: `${correctionEventId}-s${laterId}`,
      correctionEventId,
      studentId: target.id,
      trackingId: target.trackingId,
      studentName: target.name,
      stageId: laterId,
      stageName: DEMO_STAGES[laterId - 1].fullName || DEMO_STAGES[laterId - 1].name,
      action: "STAGE_RESET",
      previousStatus: "COMPLETED",
      newStatus: "LOCKED",
      performedBy: staff.name,
      performedById: staff.id,
      timestampLabel: timeLabel,
      sortMinutes: nextClock,
      reason,
    });
    seq += 1;
  }

  // Separate audit entry for the corrected stage itself (COMPLETED -> PENDING)
  createdEntries.push({
    id: `log-${seq}`,
    seq,
    eventId: `${correctionEventId}-s${stageId}`,
    correctionEventId,
    studentId: target.id,
    trackingId: target.trackingId,
    studentName: target.name,
    stageId,
    stageName: DEMO_STAGES[stageId - 1].fullName || DEMO_STAGES[stageId - 1].name,
    action: "STAGE_RESET",
    previousStatus: "COMPLETED",
    newStatus: "PENDING",
    performedBy: staff.name,
    performedById: staff.id,
    timestampLabel: timeLabel,
    sortMinutes: nextClock,
    reason,
  });
  seq += 1;

  const nextCompletedAtByStage = { ...target.completedAtByStage };
  for (let clearId = stageId; clearId <= 10; clearId += 1) {
    delete nextCompletedAtByStage[clearId];
  }

  const updatedStudent = {
    ...target,
    completedAtByStage: nextCompletedAtByStage,
    completedStagesCount: stageId - 1,
    currentStage: stageId,
    status: "IN_PROGRESS",
    journeyCompletedAt: null,
  };

  const nextStudents = [...state.students];
  nextStudents[idx] = updatedStudent;

  // Original STAGE_COMPLETED entries in state.logs remain untouched; prepend new correction entries
  state = {
    ...state,
    students: nextStudents,
    logs: [...createdEntries.reverse(), ...state.logs],
    nextSeq: seq,
    nextCorrectionSeq: state.nextCorrectionSeq + 1,
    clockMinutes: nextClock,
  };
  emitChange();
  return {
    student: updatedStudent,
    lockedLaterStages: Array.from(
      { length: Math.max(0, prevCompletedCount - stageId) },
      (_, i) => stageId + 1 + i,
    ),
  };
}

export function updateStudentCategoryInStore(studentId, stageId, nextCategory) {
  if (stageId !== 1 && stageId !== 3) return null;

  const idx = state.students.findIndex((s) => s.id === studentId);
  if (idx === -1) return null;

  const target = state.students[idx];
  const nextClock = state.clockMinutes + 1;
  const timeLabel = formatMinutesAsIstTime(nextClock);
  const staff = getStaffForStage(stageId);
  const stageMeta = DEMO_STAGES[stageId - 1];
  const seq = state.nextSeq;
  const prevCategory = target.category;
  const changed = prevCategory !== nextCategory;

  const updatedStudent = {
    ...target,
    category: nextCategory,
  };

  const nextStudents = [...state.students];
  nextStudents[idx] = updatedStudent;

  const newLog = {
    id: `log-${seq}`,
    seq,
    eventId: `cat-live-${seq}`,
    correctionEventId: null,
    studentId: target.id,
    trackingId: target.trackingId,
    studentName: target.name,
    stageId,
    stageName: stageMeta.fullName || stageMeta.name,
    action: "CATEGORY_CHANGED",
    previousStatus: prevCategory,
    newStatus: nextCategory,
    performedBy: staff.name,
    performedById: staff.id,
    timestampLabel: timeLabel,
    sortMinutes: nextClock,
    reason: changed
      ? `Updated from ${prevCategory} to ${nextCategory} at Step ${stageId}.`
      : `Confirmed ${nextCategory} at Step ${stageId}.`,
  };

  state = {
    ...state,
    students: nextStudents,
    logs: [newLog, ...state.logs],
    nextSeq: seq + 1,
    clockMinutes: nextClock,
  };
  emitChange();
  return { student: updatedStudent, log: newLog, changed };
}
