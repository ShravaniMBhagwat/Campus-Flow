import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  buildStudentJourney,
  DEMO_CATEGORIES,
  DEMO_DEPARTMENTS,
  DEMO_STAGES,
  getStaffForStage,
  getStageWaitingSince,
  parseIstTimeToMinutes,
} from "./demoData.js";
import {
  completeStudentStageInStore,
  correctStudentStageInStore,
  getDemoStoreSnapshot,
  resetDemoStore,
  subscribeDemoStore,
  updateStudentCategoryInStore,
} from "./demoStore.js";

const PAGE_SIZE = 10;

/**
 * Data-provider hook supplying Staff Queue state & mutations from the in-memory
 * demo store. Presentational UI in StaffQueueView receives only props returned here
 * so this hook can be swapped for an API-backed hook later without UI rewrites.
 */
export function useDemoStaffQueue({ initialStage = 3 } = {}) {
  const store = useSyncExternalStore(
    subscribeDemoStore,
    getDemoStoreSnapshot,
    getDemoStoreSnapshot,
  );

  const [selectedStageId, setSelectedStageId] = useState(initialStage);
  const [activeTab, setActiveTab] = useState("waiting");
  const [searchQuery, setSearchQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState("time_asc");
  const [page, setPage] = useState(1);
  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [viewMode, setViewMode] = useState("live");

  const activeStage = useMemo(
    () => DEMO_STAGES.find((s) => s.id === selectedStageId) || DEMO_STAGES[2],
    [selectedStageId],
  );

  const assignedStaff = useMemo(
    () => getStaffForStage(selectedStageId),
    [selectedStageId],
  );

  // Split started students into Waiting vs Completed for the currently selected stage
  const { waitingAll, completedAll } = useMemo(() => {
    const waiting = [];
    const completed = [];

    for (const st of store.students) {
      if (!st.hasStarted) continue;

      if (st.status === "IN_PROGRESS" && st.currentStage === selectedStageId) {
        const waitingSince = getStageWaitingSince(st, selectedStageId);
        waiting.push({
          ...st,
          tabStatus: "current",
          stageStatusLabel: "Waiting",
          stageTime: waitingSince,
          stageTimeMinutes: parseIstTimeToMinutes(waitingSince),
        });
      } else if (
        st.status === "COMPLETED" ||
        st.completedStagesCount >= selectedStageId
      ) {
        const completedAt = st.completedAtByStage?.[selectedStageId] || "—";
        completed.push({
          ...st,
          tabStatus: "done",
          stageStatusLabel: "Completed",
          stageTime: completedAt,
          stageTimeMinutes: parseIstTimeToMinutes(completedAt),
        });
      }
    }

    return { waitingAll: waiting, completedAll: completed };
  }, [store.students, selectedStageId]);

  const rawTabRows = useMemo(() => {
    if (viewMode === "empty") return [];
    return activeTab === "waiting" ? waitingAll : completedAll;
  }, [activeTab, completedAll, viewMode, waitingAll]);

  const filteredRows = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = rawTabRows.filter((row) => {
      if (
        departmentFilter !== "all" &&
        String(row.departmentId) !== String(departmentFilter)
      ) {
        return false;
      }
      if (query) {
        const matchTracking = String(row.trackingId || "")
          .toLowerCase()
          .includes(query);
        const matchName = String(row.name || "").toLowerCase().includes(query);
        if (!matchTracking && !matchName) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortOrder === "time_desc") {
        return b.stageTimeMinutes - a.stageTimeMinutes || b.id - a.id;
      }
      if (sortOrder === "tracking_asc") {
        return String(a.trackingId).localeCompare(String(b.trackingId));
      }
      if (sortOrder === "student_asc") {
        return a.name.localeCompare(b.name);
      }
      return a.stageTimeMinutes - b.stageTimeMinutes || a.id - b.id;
    });
    return sorted;
  }, [rawTabRows, departmentFilter, searchQuery, sortOrder]);

  const totalRows = filteredRows.length;
  const totalPages = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));

  // Clamp page cleanly if completing/correcting shrinks the last page
  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const safePage = Math.min(page, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRows.slice(start, start + PAGE_SIZE);
  }, [filteredRows, safePage]);

  const selectedStudent = useMemo(() => {
    if (selectedStudentId === null) return null;
    return store.students.find((s) => s.id === selectedStudentId) || null;
  }, [store.students, selectedStudentId]);

  const selectedStudentJourney = useMemo(() => {
    if (!selectedStudent) return null;
    return buildStudentJourney(selectedStudent, {
      currentStage: selectedStudent.currentStage || 1,
      completed: selectedStudent.status === "COMPLETED",
      extraTimestamps: selectedStudent.completedAtByStage,
    });
  }, [selectedStudent]);

  const selectedStudentHistory = useMemo(() => {
    if (!selectedStudent) return [];
    return store.logs.filter((entry) => entry.studentId === selectedStudent.id);
  }, [store.logs, selectedStudent]);

  // Precompute which later stages would become locked if the current staff stage is corrected
  const getLockPreviewForStudent = useCallback(
    (student) => {
      if (!student || !student.hasStarted) return [];
      const locked = [];
      for (
        let stageNum = selectedStageId + 1;
        stageNum <= student.completedStagesCount;
        stageNum += 1
      ) {
        locked.push(stageNum);
      }
      return locked;
    },
    [selectedStageId],
  );

  const handleStageChange = useCallback((nextStageId) => {
    setSelectedStageId(Number(nextStageId));
    setPage(1);
    setSelectedStudentId(null);
    setViewMode("live");
  }, []);

  const handleTabChange = useCallback((nextTab) => {
    setActiveTab(nextTab);
    setPage(1);
    setSelectedStudentId(null);
  }, []);

  const handleSearchChange = useCallback((value) => {
    setSearchQuery(value);
    setPage(1);
  }, []);

  const handleDepartmentChange = useCallback((value) => {
    setDepartmentFilter(value);
    setPage(1);
  }, []);

  const handleSortOrderChange = useCallback((value) => {
    setSortOrder(value);
    setPage(1);
  }, []);

  const confirmStudentStage = useCallback(
    (studentId) => {
      return completeStudentStageInStore(studentId, selectedStageId);
    },
    [selectedStageId],
  );

  const correctStudentStage = useCallback(
    (studentId, reason) => {
      return correctStudentStageInStore(studentId, selectedStageId, reason);
    },
    [selectedStageId],
  );

  const changeStudentCategory = useCallback(
    (studentId, nextCategory) => {
      return updateStudentCategoryInStore(
        studentId,
        selectedStageId,
        nextCategory,
      );
    },
    [selectedStageId],
  );

  const resetDemo = useCallback(() => {
    resetDemoStore();
    setPage(1);
    setSearchQuery("");
    setDepartmentFilter("all");
    setActiveTab("waiting");
    setSelectedStudentId(null);
    setViewMode("live");
  }, []);

  return {
    stages: DEMO_STAGES,
    departments: DEMO_DEPARTMENTS,
    categories: DEMO_CATEGORIES,
    selectedStageId,
    activeStage,
    assignedStaff,
    activeTab,
    waitingCount: viewMode === "empty" ? 0 : waitingAll.length,
    completedCount: viewMode === "empty" ? 0 : completedAll.length,
    searchQuery,
    departmentFilter,
    sortOrder,
    page: safePage,
    pageSize: PAGE_SIZE,
    totalRows,
    totalPages,
    rows: paginatedRows,
    selectedStudent,
    selectedStudentJourney,
    selectedStudentHistory,
    canChangeCategory: selectedStageId === 1 || selectedStageId === 3,
    loading: viewMode === "loading",
    error: viewMode === "error",
    viewMode,
    setViewMode,
    setSelectedStageId: handleStageChange,
    setActiveTab: handleTabChange,
    setSearchQuery: handleSearchChange,
    setDepartmentFilter: handleDepartmentChange,
    setSortOrder: handleSortOrderChange,
    setPage,
    selectStudent: setSelectedStudentId,
    closeStudentPanel: () => setSelectedStudentId(null),
    getLockPreviewForStudent,
    confirmStudentStage,
    correctStudentStage,
    changeStudentCategory,
    resetDemo,
  };
}
