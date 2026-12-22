import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import { fetchStaffQueueRequest } from "../lib/api.js";
import {
  formatIstDateTime,
  formatWaitingMinutes,
  getDepartmentShortLabel,
} from "../lib/staffFormatters.js";

const PAGE_SIZE = 10;
const BASE_POLL_MS = 15000;
const JITTER_MS = 3000;
const MAX_BACKOFF_MS = 60000;

export function useStaffQueue({ stageId, onPollCycle } = {}) {
  const { token, user } = useAuth();
  const isStaffAuthenticated = Boolean(token && user && user.role === "STAFF");
  const enabled = isStaffAuthenticated && Boolean(stageId);

  const [activeTab, setActiveTabState] = useState("waiting");
  const [searchInput, setSearchInputState] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [departmentFilter, setDepartmentFilterState] = useState("all");
  const [sortOrder, setSortOrderState] = useState("oldest");
  const [page, setPage] = useState(1);

  const [rawRows, setRawRows] = useState([]);
  const [totalRows, setTotalRows] = useState(0);
  const [counts, setCounts] = useState({ waiting: 0, completed: 0 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reconnecting, setReconnecting] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const hasLoadedRef = useRef(false);
  const inFlightControllerRef = useRef(null);
  const pollTimerRef = useRef(null);
  const backoffDelayRef = useRef(BASE_POLL_MS);
  const stoppedRef = useRef(false);
  const requestSeqRef = useRef(0);
  const onPollCycleRef = useRef(onPollCycle);
  onPollCycleRef.current = onPollCycle;

  // Debounce Tracking ID search by 300ms and reset page to 1 when the debounced value applies.
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === debouncedSearch) return undefined;
    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, debouncedSearch]);

  // Tick every 30s so "waiting for N min" stays up to date without waiting for a poll.
  useEffect(() => {
    if (!enabled) return undefined;
    const id = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(id);
  }, [enabled]);

  // Clear all queue state immediately when signed out or unauthorized.
  useEffect(() => {
    if (!isStaffAuthenticated) {
      stoppedRef.current = true;
      clearTimeout(pollTimerRef.current);
      inFlightControllerRef.current?.abort();
      hasLoadedRef.current = false;
      backoffDelayRef.current = BASE_POLL_MS;
      setRawRows([]);
      setTotalRows(0);
      setCounts({ waiting: 0, completed: 0 });
      setError("");
      setReconnecting(false);
      setLoading(false);
      setSearchInputState("");
      setDebouncedSearch("");
      setDepartmentFilterState("all");
      setActiveTabState("waiting");
      setSortOrderState("oldest");
      setPage(1);
    }
  }, [isStaffAuthenticated]);

  const clearQueueQueryForStageReset = useCallback(() => {
    setPage(1);
  }, []);

  const prevStageIdRef = useRef(stageId);
  useEffect(() => {
    if (prevStageIdRef.current !== stageId) {
      prevStageIdRef.current = stageId;
      hasLoadedRef.current = false;
      setRawRows([]);
      setTotalRows(0);
      setCounts({ waiting: 0, completed: 0 });
      setPage(1);
    }
  }, [stageId]);

  const fetchQueue = useCallback(
    async ({ background = false } = {}) => {
      if (!enabled) return null;

      inFlightControllerRef.current?.abort();
      const controller = new AbortController();
      inFlightControllerRef.current = controller;
      const seq = ++requestSeqRef.current;

      if (!background && !hasLoadedRef.current) {
        setLoading(true);
      }
      if (!background) {
        setError("");
      }

      try {
        const data = await fetchStaffQueueRequest({
          stageId,
          tab: activeTab,
          search: debouncedSearch,
          departmentId: departmentFilter,
          sort: sortOrder,
          page,
          pageSize: PAGE_SIZE,
          signal: controller.signal,
        });

        if (seq !== requestSeqRef.current) return null;

        hasLoadedRef.current = true;
        backoffDelayRef.current = BASE_POLL_MS;
        setRawRows(Array.isArray(data?.rows) ? data.rows : []);
        setTotalRows(Number(data?.total || 0));
        setCounts({
          waiting: Number(data?.counts?.waiting || 0),
          completed: Number(data?.counts?.completed || 0),
        });
        setNowMs(Date.now());
        setError("");
        setReconnecting(false);
        return data;
      } catch (err) {
        if (err?.name === "AbortError" || seq !== requestSeqRef.current) {
          return null;
        }
        if (err?.status === 401) {
          stoppedRef.current = true;
          clearTimeout(pollTimerRef.current);
          setRawRows([]);
          setTotalRows(0);
          setCounts({ waiting: 0, completed: 0 });
          return null;
        }

        if (hasLoadedRef.current) {
          // Keep the last loaded queue on screen while backing off.
          setReconnecting(true);
          backoffDelayRef.current = Math.min(
            backoffDelayRef.current * 2,
            MAX_BACKOFF_MS,
          );
        } else {
          setError(err?.message || "Could not load queue for this stage.");
        }
        return null;
      } finally {
        if (seq === requestSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [enabled, stageId, activeTab, debouncedSearch, departmentFilter, sortOrder, page],
  );

  // Foreground fetch on filter/tab/sort/page/stage changes
  useEffect(() => {
    if (!enabled) return undefined;
    stoppedRef.current = false;
    fetchQueue({ background: false });

    return () => {
      inFlightControllerRef.current?.abort();
    };
  }, [enabled, fetchQueue]);

  // Background polling (15s +/- 3s jitter, pause on hidden, refresh on visible, backoff on error)
  useEffect(() => {
    if (!enabled) return undefined;
    let active = true;

    function scheduleNext() {
      clearTimeout(pollTimerRef.current);
      if (!active || stoppedRef.current || document.hidden) return;

      const jitter = Math.floor((Math.random() * 2 - 1) * JITTER_MS);
      const delay = Math.max(4000, backoffDelayRef.current + jitter);
      pollTimerRef.current = setTimeout(async () => {
        if (!active || stoppedRef.current || document.hidden) return;
        await fetchQueue({ background: true });
        if (!stoppedRef.current) {
          onPollCycleRef.current?.();
          scheduleNext();
        }
      }, delay);
    }

    function handleVisibilityChange() {
      if (document.hidden) {
        clearTimeout(pollTimerRef.current);
      } else if (active && !stoppedRef.current) {
        fetchQueue({ background: true }).then(() => {
          if (!stoppedRef.current) {
            onPollCycleRef.current?.();
            scheduleNext();
          }
        });
      }
    }

    scheduleNext();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      active = false;
      clearTimeout(pollTimerRef.current);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [enabled, fetchQueue]);

  const totalPages = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));

  // Clamp page cleanly if completing/correcting shrinks the last page
  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const rows = useMemo(() => {
    return rawRows.map((row) => {
      const isWaiting = activeTab === "waiting";
      return {
        id: row.trackingId,
        trackingId: row.trackingId,
        name: row.studentName,
        departmentName: row.departmentName,
        departmentCode: getDepartmentShortLabel(row.departmentName),
        tabStatus: isWaiting ? "current" : "done",
        stageStatusLabel: isWaiting ? "Waiting" : "Completed",
        stageTime: isWaiting
          ? formatWaitingMinutes(row.waitingSince, nowMs)
          : formatIstDateTime(row.completedAt),
        stageTimeMs: isWaiting
          ? new Date(row.waitingSince || 0).getTime()
          : new Date(row.completedAt || 0).getTime(),
      };
    });
  }, [rawRows, activeTab, nowMs]);

  const setActiveTab = useCallback((nextTab) => {
    setActiveTabState(nextTab);
    setPage(1);
  }, []);

  const setSearchInput = useCallback((value) => {
    setSearchInputState(value);
  }, []);

  const setDepartmentFilter = useCallback((value) => {
    setDepartmentFilterState(value);
    setPage(1);
  }, []);

  const setSortOrder = useCallback((value) => {
    setSortOrderState(value);
    setPage(1);
  }, []);

  const refreshQueue = useCallback(() => {
    backoffDelayRef.current = BASE_POLL_MS;
    return fetchQueue({ background: true });
  }, [fetchQueue]);

  const retry = useCallback(() => {
    hasLoadedRef.current = false;
    backoffDelayRef.current = BASE_POLL_MS;
    return fetchQueue({ background: false });
  }, [fetchQueue]);

  return {
    activeTab,
    setActiveTab,
    searchInput,
    setSearchInput,
    departmentFilter,
    setDepartmentFilter,
    sortOrder,
    setSortOrder,
    page,
    setPage,
    pageSize: PAGE_SIZE,
    totalRows,
    totalPages,
    waitingCount: counts.waiting,
    completedCount: counts.completed,
    rows,
    loading,
    error,
    reconnecting,
    refreshQueue,
    retry,
    clearQueueQueryForStageReset,
  };
}
