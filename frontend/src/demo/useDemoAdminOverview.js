import { useMemo, useSyncExternalStore } from "react";
import {
  DEMO_DEPARTMENTS,
  DEMO_STAFF_MEMBERS,
  DEMO_STAGES,
  getDemoSummary,
} from "./demoData.js";
import {
  getDemoStoreSnapshot,
  resetDemoStore,
  subscribeDemoStore,
} from "./demoStore.js";

/**
 * Counts distinct correction actions (one per correctionEventId) so multi-stage
 * lock cascades count as a single correction event in KPI and staff metrics.
 */
export function countUniqueCorrectionEvents(logs) {
  const eventIds = new Set();
  for (const log of logs) {
    if (log.action === "STAGE_RESET" && log.correctionEventId) {
      eventIds.add(log.correctionEventId);
    }
  }
  return eventIds.size;
}

/**
 * Data-provider hook supplying computed Admin Overview metrics from the live
 * demo store. Presentational components receive plain props and never import from src/demo/.
 */
export function useDemoAdminOverview() {
  const store = useSyncExternalStore(
    subscribeDemoStore,
    getDemoStoreSnapshot,
    getDemoStoreSnapshot,
  );

  return useMemo(() => {
    const summary = getDemoSummary(store.students);
    const correctionsLogged = countUniqueCorrectionEvents(store.logs);

    // Build 10-stage pipeline stops & find busiest waiting stage
    let maxWaiting = 0;
    let busiestStageId = 1;
    for (const stage of DEMO_STAGES) {
      const count = summary.stageCounts[stage.id] || 0;
      if (count > maxWaiting) {
        maxWaiting = count;
        busiestStageId = stage.id;
      }
    }

    const pipelineStages = DEMO_STAGES.map((stage) => {
      const count = summary.stageCounts[stage.id] || 0;
      return {
        id: stage.id,
        code: stage.code,
        name: stage.name,
        fullName: stage.fullName || stage.name,
        waitingCount: count,
        isBusiest: maxWaiting > 0 && stage.id === busiestStageId,
        sharePercent:
          maxWaiting > 0 ? Math.round((count / maxWaiting) * 100) : 0,
      };
    });

    // Per-department breakdown derived directly from store.students
    const departmentMap = Object.fromEntries(
      DEMO_DEPARTMENTS.map((dept) => [
        dept.id,
        {
          id: dept.id,
          code: dept.code,
          department: dept.name,
          registered: 0,
          inProgress: 0,
          completed: 0,
          started: 0,
        },
      ]),
    );

    for (const student of store.students) {
      const row = departmentMap[student.departmentId];
      if (!row) continue;
      row.registered += 1;
      if (!student.hasStarted) continue;
      row.started += 1;
      if (student.status === "COMPLETED") {
        row.completed += 1;
      } else {
        row.inProgress += 1;
      }
    }

    const departmentRows = DEMO_DEPARTMENTS.map((dept) => {
      const row = departmentMap[dept.id];
      const completionRate =
        row.registered > 0
          ? Math.round((row.completed / row.registered) * 100)
          : 0;
      return {
        ...row,
        completionRate,
      };
    });

    const totalsRow = {
      department: "Total (All Departments)",
      registered: departmentRows.reduce((sum, r) => sum + r.registered, 0),
      inProgress: departmentRows.reduce((sum, r) => sum + r.inProgress, 0),
      completed: departmentRows.reduce((sum, r) => sum + r.completed, 0),
      completionRate:
        summary.totalStudents > 0
          ? Math.round((summary.completedCount / summary.totalStudents) * 100)
          : 0,
    };

    // Staff-wise completions & unique correction actions per stage staff account
    const staffStats = Object.fromEntries(
      DEMO_STAFF_MEMBERS.map((staff) => [
        staff.id,
        {
          id: staff.id,
          name: staff.name,
          email: staff.email,
          stageId: staff.stageId,
          stageLabel: `${DEMO_STAGES[staff.stageId - 1].code} ${DEMO_STAGES[staff.stageId - 1].name}`,
          completions: 0,
          correctionEvents: new Set(),
        },
      ]),
    );

    for (const log of store.logs) {
      const entry = staffStats[log.performedById];
      if (!entry) continue;
      if (log.action === "STAGE_COMPLETED") {
        entry.completions += 1;
      } else if (log.action === "STAGE_RESET" && log.correctionEventId) {
        entry.correctionEvents.add(log.correctionEventId);
      }
    }

    const staffCompletions = DEMO_STAFF_MEMBERS.map((staff) => {
      const item = staffStats[staff.id];
      return {
        id: item.id,
        name: item.name,
        email: item.email,
        stageId: item.stageId,
        stageLabel: item.stageLabel,
        completions: item.completions,
        corrections: item.correctionEvents.size,
      };
    });

    const recentActivity = store.logs.slice(0, 8);

    return {
      kpis: {
        totalStudents: summary.totalStudents,
        inProgressCount: summary.inProgressCount,
        completedCount: summary.completedCount,
        correctionsLogged,
      },
      busiestStage:
        pipelineStages.find((s) => s.id === busiestStageId) || pipelineStages[0],
      pipelineStages,
      departmentRows,
      totalsRow,
      staffCompletions,
      recentActivity,
      resetDemo: resetDemoStore,
    };
  }, [store]);
}
