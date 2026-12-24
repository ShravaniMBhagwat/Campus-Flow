import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import {
  fetchAdminActivityRequest,
  fetchAdminStaffReportRequest,
} from "../lib/api.js";
import { formatIstDateTime } from "../lib/staffFormatters.js";
import { useAdminPolling } from "./useAdminPolling.js";

const PAGE_SIZE = 20;

export function useAdminActivity() {
  const { token, user } = useAuth();
  const isAdminAuthenticated = Boolean(token && user && user.role === "ADMIN");

  const [action, setActionState] = useState("");
  const [staffId, setStaffIdState] = useState("");
  const [stageOrder, setStageOrderState] = useState("");
  const [from, setFromState] = useState("");
  const [to, setToState] = useState("");
  const [correctionsOnly, setCorrectionsOnlyState] = useState(false);
  const [page, setPage] = useState(1);

  const [staffOptions, setStaffOptions] = useState([]);
  const [rows, setRows] = useState([]);
  const [totalRows, setTotalRows] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [forbidden, setForbidden] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);

  const hasLoadedRef = useRef(false);
  const controllerRef = useRef(null);
  const seqRef = useRef(0);

  const dateRangeError =
    from && to && from > to ? "From date cannot be after To date." : "";

  useEffect(() => {
    if (!isAdminAuthenticated) {
      controllerRef.current?.abort();
      hasLoadedRef.current = false;
      setStaffOptions([]);
      setRows([]);
      setTotalRows(0);
      setError("");
      setForbidden(false);
      setReconnecting(false);
      setLoading(false);
    }
  }, [isAdminAuthenticated]);

  useEffect(() => {
    if (!isAdminAuthenticated) return undefined;
    const controller = new AbortController();
    let active = true;

    fetchAdminStaffReportRequest({ signal: controller.signal })
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res?.staff) ? res.staff : [];
        setStaffOptions(
          list.map((s) => ({ id: s.staffId, name: s.name })),
        );
      })
      .catch(() => {
        // Main activity fetch handles 401/403/network state.
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [isAdminAuthenticated]);

  const loadActivity = useCallback(
    async ({ background = false } = {}) => {
      if (!isAdminAuthenticated || dateRangeError) return false;

      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;
      const seq = ++seqRef.current;

      if (!background) {
        setLoading(true);
        setError("");
        setForbidden(false);
      }

      try {
        const res = await fetchAdminActivityRequest({
          action: correctionsOnly ? "" : action,
          staffId,
          stageOrder,
          from,
          to,
          correctionsOnly,
          page,
          pageSize: PAGE_SIZE,
          signal: controller.signal,
        });

        if (seq !== seqRef.current) return true;

        hasLoadedRef.current = true;
        setRows(Array.isArray(res?.rows) ? res.rows : []);
        setTotalRows(Number(res?.total || 0));
        setError("");
        setForbidden(false);
        setReconnecting(false);
        return true;
      } catch (err) {
        if (err?.name === "AbortError" || seq !== seqRef.current) {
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
              "You do not have administrator access to view the activity log.",
          );
          setReconnecting(false);
          return false;
        }
        if (background && hasLoadedRef.current) {
          setReconnecting(true);
        } else {
          setError(err?.message || "Could not load activity log.");
        }
        return true;
      } finally {
        if (seq === seqRef.current) {
          setLoading(false);
        }
      }
    },
    [
      isAdminAuthenticated,
      dateRangeError,
      action,
      staffId,
      stageOrder,
      from,
      to,
      correctionsOnly,
      page,
    ],
  );

  useEffect(() => {
    if (!isAdminAuthenticated || dateRangeError) return undefined;
    loadActivity({ background: false });
    return () => controllerRef.current?.abort();
  }, [isAdminAuthenticated, dateRangeError, loadActivity]);

  useAdminPolling({
    enabled: isAdminAuthenticated && !forbidden && !dateRangeError,
    intervalMs: 30000,
    onPoll: () => loadActivity({ background: true }),
  });

  const mappedRows = useMemo(
    () =>
      rows.map((entry, idx) => ({
        id: `${entry.time || "t"}-${entry.trackingId}-${entry.action}-${entry.stageOrder ?? "0"}-${idx}`,
        timeLabel: formatIstDateTime(entry.time),
        staffName: entry.staffName,
        action: entry.action,
        stageOrder: entry.stageOrder,
        trackingId: entry.trackingId,
        previousValue: entry.previousValue,
        newValue: entry.newValue,
        reason: entry.reason,
        referenceNumber: entry.referenceNumber,
        correctionEventId: entry.correctionEventId,
      })),
    [rows],
  );

  const totalPages = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));

  const setAction = useCallback((val) => {
    setActionState(val);
    setPage(1);
  }, []);

  const setStaffId = useCallback((val) => {
    setStaffIdState(val);
    setPage(1);
  }, []);

  const setStageOrder = useCallback((val) => {
    setStageOrderState(val);
    setPage(1);
  }, []);

  const setFrom = useCallback((val) => {
    setFromState(val);
    setPage(1);
  }, []);

  const setTo = useCallback((val) => {
    setToState(val);
    setPage(1);
  }, []);

  const setCorrectionsOnly = useCallback((checked) => {
    const next = Boolean(checked);
    setCorrectionsOnlyState(next);
    if (next) {
      setActionState("");
    }
    setPage(1);
  }, []);

  const clearFilters = useCallback(() => {
    setActionState("");
    setStaffIdState("");
    setStageOrderState("");
    setFromState("");
    setToState("");
    setCorrectionsOnlyState(false);
    setPage(1);
  }, []);

  const retry = useCallback(() => {
    hasLoadedRef.current = false;
    loadActivity({ background: false });
  }, [loadActivity]);

  return {
    staffOptions,
    action,
    setAction,
    staffId,
    setStaffId,
    stageOrder,
    setStageOrder,
    from,
    setFrom,
    to,
    setTo,
    dateRangeError,
    correctionsOnly,
    setCorrectionsOnly,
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
    clearFilters,
    retry,
  };
}
