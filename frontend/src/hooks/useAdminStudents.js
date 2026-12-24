import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import {
  exportAdminStudentsCsvRequest,
  fetchAdminCategoriesRequest,
  fetchAdminDepartmentsRequest,
  fetchAdminJourneyRequest,
  fetchAdminStudentsRequest,
  unlockAdminStudentRequest,
} from "../lib/api.js";
import {
  formatIstDateTime,
  getDepartmentShortLabel,
  maskMobileLast2,
} from "../lib/staffFormatters.js";
import { useAdminPolling } from "./useAdminPolling.js";

const PAGE_SIZE = 10;

export function useAdminStudents() {
  const { token, user } = useAuth();
  const isAdminAuthenticated = Boolean(token && user && user.role === "ADMIN");

  // Search text stays in React state only (never mirrored to browser URL or logs).
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [departmentId, setDepartmentIdState] = useState("");
  const [categoryId, setCategoryIdState] = useState("");
  const [status, setStatusState] = useState("");
  const [stageOrder, setStageOrderState] = useState("");
  const [sort, setSortState] = useState("trackingId");
  const [page, setPage] = useState(1);

  const [departments, setDepartments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [rows, setRows] = useState([]);
  const [totalRows, setTotalRows] = useState(0);
  const [unlocking, setUnlocking] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [forbidden, setForbidden] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);

  const [selectedTrackingId, setSelectedTrackingId] = useState(null);
  const [rawJourney, setRawJourney] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  const hasLoadedRef = useRef(false);
  const listAbortRef = useRef(null);
  const listSeqRef = useRef(0);
  const detailAbortRef = useRef(null);
  const detailSeqRef = useRef(0);
  const selectedTrackingIdRef = useRef(selectedTrackingId);
  selectedTrackingIdRef.current = selectedTrackingId;

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === debouncedSearch) return undefined;
    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, debouncedSearch]);

  useEffect(() => {
    if (!isAdminAuthenticated) {
      listAbortRef.current?.abort();
      detailAbortRef.current?.abort();
      hasLoadedRef.current = false;
      setDepartments([]);
      setCategories([]);
      setRows([]);
      setTotalRows(0);
      setSelectedTrackingId(null);
      setRawJourney(null);
      setError("");
      setForbidden(false);
      setReconnecting(false);
      setLoading(false);
      setDetailLoading(false);
      setDetailError("");
    }
  }, [isAdminAuthenticated]);

  // Load filter metadata once when authenticated.
  useEffect(() => {
    if (!isAdminAuthenticated) return undefined;
    const controller = new AbortController();
    let active = true;

    Promise.all([
      fetchAdminDepartmentsRequest({ signal: controller.signal }),
      fetchAdminCategoriesRequest({ signal: controller.signal }),
    ])
      .then(([deptRes, catRes]) => {
        if (!active) return;
        setDepartments(Array.isArray(deptRes?.departments) ? deptRes.departments : []);
        setCategories(Array.isArray(catRes?.categories) ? catRes.categories : []);
      })
      .catch(() => {
        // Main list request handles 401/403/network state.
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [isAdminAuthenticated]);

  const loadStudents = useCallback(
    async ({ background = false } = {}) => {
      if (!isAdminAuthenticated) return false;

      listAbortRef.current?.abort();
      const controller = new AbortController();
      listAbortRef.current = controller;
      const seq = ++listSeqRef.current;

      if (!background) {
        setLoading(true);
        setError("");
        setForbidden(false);
      }

      try {
        const res = await fetchAdminStudentsRequest({
          search: debouncedSearch,
          departmentId,
          categoryId,
          status,
          stageOrder,
          sort,
          page,
          pageSize: PAGE_SIZE,
          signal: controller.signal,
        });

        if (seq !== listSeqRef.current) return true;

        hasLoadedRef.current = true;
        setRows(Array.isArray(res?.rows) ? res.rows : []);
        setTotalRows(Number(res?.total || 0));
        setError("");
        setForbidden(false);
        setReconnecting(false);
        return true;
      } catch (err) {
        if (err?.name === "AbortError" || seq !== listSeqRef.current) {
          return true;
        }
        if (err?.status === 401) {
          setRows([]);
          return false;
        }
        if (err?.status === 403) {
          setForbidden(true);
          setError(
            err?.message ||
              "You do not have administrator access to view student records.",
          );
          setReconnecting(false);
          return false;
        }
        if (background && hasLoadedRef.current) {
          setReconnecting(true);
        } else {
          setError(err?.message || "Could not load student records.");
        }
        return true;
      } finally {
        if (seq === listSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [
      isAdminAuthenticated,
      debouncedSearch,
      departmentId,
      categoryId,
      status,
      stageOrder,
      sort,
      page,
    ],
  );

  // Abort and fetch immediately whenever filters, debounced search, sort, or page change.
  useEffect(() => {
    if (!isAdminAuthenticated) return undefined;
    loadStudents({ background: false });
    return () => listAbortRef.current?.abort();
  }, [isAdminAuthenticated, loadStudents]);

  const loadJourney = useCallback(
    async (trackingId, { silent = false } = {}) => {
      if (!isAdminAuthenticated || !trackingId) return;

      detailAbortRef.current?.abort();
      const controller = new AbortController();
      detailAbortRef.current = controller;
      const seq = ++detailSeqRef.current;

      if (!silent) {
        setDetailLoading(true);
        setDetailError("");
      }

      try {
        const res = await fetchAdminJourneyRequest(trackingId, {
          signal: controller.signal,
        });
        if (
          seq !== detailSeqRef.current ||
          selectedTrackingIdRef.current !== trackingId
        ) {
          return;
        }
        setRawJourney(res);
        setDetailError("");
      } catch (err) {
        if (err?.name === "AbortError" || seq !== detailSeqRef.current) return;
        if (err?.status === 401) {
          setSelectedTrackingId(null);
          setRawJourney(null);
          return;
        }
        if (err?.status === 403) {
          setForbidden(true);
          setError(err?.message || "Administrator access required.");
          return;
        }
        if (!silent) {
          setDetailError(err?.message || "Could not load student journey.");
        }
      } finally {
        if (!silent && seq === detailSeqRef.current) {
          setDetailLoading(false);
        }
      }
    },
    [isAdminAuthenticated],
  );

  useAdminPolling({
    enabled: isAdminAuthenticated && !forbidden,
    intervalMs: 30000,
    onPoll: async () => {
      const ok = await loadStudents({ background: true });
      if (ok && selectedTrackingIdRef.current) {
        await loadJourney(selectedTrackingIdRef.current, { silent: true });
      }
      return ok;
    },
  });

  const openJourney = useCallback(
    (trackingId) => {
      if (!trackingId) return;
      setSelectedTrackingId(trackingId);
      setRawJourney((prev) => (prev?.trackingId === trackingId ? prev : null));
      loadJourney(trackingId, { silent: false });
    },
    [loadJourney],
  );

  const closeJourney = useCallback(() => {
    detailAbortRef.current?.abort();
    setSelectedTrackingId(null);
    setRawJourney(null);
    setDetailError("");
  }, []);

  const mappedRows = useMemo(
    () =>
      rows.map((row, idx) => ({
        rowKey: row.trackingId || `not-started-${page}-${idx}-${row.name}`,
        studentId: row.studentId,
        capNumber: row.capNumber || "—",
        meritNo: row.meritNo ?? null,
        meritPercent: row.meritPercent ?? null,
        gender: row.gender ?? null,
        technical: row.technical ?? null,
        admissionCategory: row.admissionCategory ?? null,
        feeCategoryName: row.feeCategoryName ?? null,
        deptCode: row.deptCode ?? null,
        admissionRound: row.admissionRound || "—",
        trackingId: row.trackingId,
        name: row.name,
        departmentName: row.departmentName,
        departmentCode: getDepartmentShortLabel(row.departmentName),
        categoryName: row.categoryName,
        status: row.status,
        isLocked: Boolean(row.isLocked),
        currentStageOrder: row.currentStageOrder,
        lastActivityLabel: row.lastActivityAt
          ? formatIstDateTime(row.lastActivityAt)
          : "—",
      })),
    [rows, page],
  );

  const detail = useMemo(() => {
    if (!rawJourney) return null;

    const stages = (rawJourney.stages || []).map((st) => {
      const stopStatus =
        st.status === "COMPLETED"
          ? "done"
          : st.status === "PENDING"
            ? "current"
            : "locked";
      let sublabel = "";
      if (stopStatus === "done") {
        const at = formatIstDateTime(st.completedAt);
        const by = st.completedByName ? ` by ${st.completedByName}` : "";
        const ref = st.referenceNumber ? ` · Ref: ${st.referenceNumber}` : "";
        sublabel = `Completed ${at}${by}${ref}`;
      } else if (stopStatus === "current") {
        sublabel = "Waiting for staff confirmation";
      } else {
        sublabel = `Unlocks after Step ${st.order - 1}`;
      }
      return {
        id: st.order,
        code: String(st.order).padStart(2, "0"),
        label: st.name,
        status: stopStatus,
        sublabel,
      };
    });

    const history = (rawJourney.history || []).map((item, idx) => ({
      id: `${item.time || "t"}-${item.action}-${item.stageOrder ?? "0"}-${idx}`,
      action: item.action,
      stageOrder: item.stageOrder,
      previousValue: item.previousValue,
      newValue: item.newValue,
      reason: item.reason,
      referenceNumber: item.referenceNumber,
      correctionEventId: item.correctionEventId,
      staffName: item.staffName,
      timestampLabel: formatIstDateTime(item.time),
    }));

    return {
      trackingId: rawJourney.trackingId,
      name: rawJourney.name,
      course: rawJourney.course,
      departmentName: rawJourney.department?.name || "",
      categoryName: rawJourney.category?.name || null,
      admissionCategory: rawJourney.admissionCategory ?? null,
      meritNo: rawJourney.meritNo ?? null,
      meritPercent: rawJourney.meritPercent ?? null,
      gender: rawJourney.gender ?? null,
      technical: rawJourney.technical ?? null,
      deptCode: rawJourney.deptCode ?? null,
      feeSummary: rawJourney.feeSummary || null,
      capNumber: rawJourney.capNumber,
      admissionRound: rawJourney.admissionRound,
      // Mask mobile except last 2 digits on detail inspection.
      maskedMobile: maskMobileLast2(rawJourney.mobile),
      email: rawJourney.email,
      status: rawJourney.status,
      createdAtLabel: formatIstDateTime(rawJourney.createdAt),
      completedAtLabel: rawJourney.completedAt
        ? formatIstDateTime(rawJourney.completedAt)
        : null,
      stages,
      history,
    };
  }, [rawJourney]);

  const totalPages = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));

  const setDepartmentId = useCallback((val) => {
    setDepartmentIdState(val);
    setPage(1);
  }, []);

  const setCategoryId = useCallback((val) => {
    setCategoryIdState(val);
    setPage(1);
  }, []);

  const setStatus = useCallback((val) => {
    setStatusState(val);
    setPage(1);
  }, []);

  const setStageOrder = useCallback((val) => {
    setStageOrderState(val);
    setPage(1);
  }, []);

  const setSort = useCallback((val) => {
    setSortState(val);
    setPage(1);
  }, []);

  const clearFilters = useCallback(() => {
    setSearchInput("");
    setDebouncedSearch("");
    setDepartmentIdState("");
    setCategoryIdState("");
    setStatusState("");
    setStageOrderState("");
    setSortState("trackingId");
    setPage(1);
  }, []);

  const retry = useCallback(() => {
    hasLoadedRef.current = false;
    loadStudents({ background: false });
  }, [loadStudents]);

  const unlockStudent = useCallback(
    async (studentId) => {
      setUnlocking(true);
      try {
        await unlockAdminStudentRequest(studentId);
        await loadStudents({ background: true });
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          message: err?.message || "Could not unlock student entry.",
        };
      } finally {
        setUnlocking(false);
      }
    },
    [loadStudents],
  );

  const exportCsv = useCallback(async () => {
    setExporting(true);
    try {
      const { blob, filename } = await exportAdminStudentsCsvRequest({
        search: debouncedSearch,
        departmentId,
        categoryId,
        status,
        stageOrder,
        sort,
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        message: err?.message || "Could not export student list.",
      };
    } finally {
      setExporting(false);
    }
  }, [debouncedSearch, departmentId, categoryId, status, stageOrder, sort]);

  return {
    departments,
    categories,
    searchInput,
    setSearchInput,
    departmentId,
    setDepartmentId,
    categoryId,
    setCategoryId,
    status,
    setStatus,
    stageOrder,
    setStageOrder,
    sort,
    setSort,
    page,
    setPage,
    pageSize: PAGE_SIZE,
    totalRows,
    totalPages,
    rows: mappedRows,
    loading,
    error,
    forbidden,
    reconnecting,
    selectedTrackingId,
    detail,
    detailLoading,
    detailError,
    openJourney,
    closeJourney,
    retryDetail: () => {
      if (selectedTrackingId) loadJourney(selectedTrackingId, { silent: false });
    },
    clearFilters,
    retry,
    unlocking,
    unlockStudent,
    exporting,
    exportCsv,
  };
}
