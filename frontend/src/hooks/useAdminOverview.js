import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import {
  fetchAdminOverviewRequest,
  fetchAdminStaffReportRequest,
} from "../lib/api.js";
import {
  formatIstDateTime,
  getDepartmentShortLabel,
} from "../lib/staffFormatters.js";
import { useAdminPolling } from "./useAdminPolling.js";

function mapOverviewData(overview, staffReport) {
  const stageCounts = Array.isArray(overview?.stageCounts)
    ? overview.stageCounts
    : [];
  const maxWaiting = Math.max(0, ...stageCounts.map((s) => s.waiting || 0));
  const stageNameMap = new Map(stageCounts.map((s) => [s.order, s.name]));

  const pipelineStages = stageCounts.map((stage) => ({
    id: stage.order,
    code: String(stage.order).padStart(2, "0"),
    name: stage.name,
    fullName: stage.name,
    waitingCount: stage.waiting || 0,
    completedCount: stage.completed || 0,
    isBusiest:
      overview?.busiestStageOrder === stage.order && (stage.waiting || 0) > 0,
    sharePercent:
      maxWaiting > 0 ? Math.round(((stage.waiting || 0) / maxWaiting) * 100) : 0,
  }));

  const busiestStage =
    pipelineStages.find((stage) => stage.isBusiest) || null;

  const rawDepartments = Array.isArray(overview?.departmentRows)
    ? overview.departmentRows
    : [];

  const departmentRows = rawDepartments.map((dept) => {
    const registered = Number(dept.registered || 0);
    const completed = Number(dept.completed || 0);
    return {
      id: dept.departmentId,
      department: dept.name,
      code: getDepartmentShortLabel(dept.name),
      registered,
      inProgress: Number(dept.inProgress || 0),
      completed,
      completionRate:
        registered > 0 ? Math.round((completed / registered) * 100) : 0,
    };
  });

  const totalRegistered = departmentRows.reduce((s, r) => s + r.registered, 0);
  const totalInProgress = departmentRows.reduce((s, r) => s + r.inProgress, 0);
  const totalCompleted = departmentRows.reduce((s, r) => s + r.completed, 0);

  const totalsRow = {
    department: "Total (All Departments)",
    registered: totalRegistered,
    inProgress: totalInProgress,
    completed: totalCompleted,
    completionRate:
      totalRegistered > 0
        ? Math.round((totalCompleted / totalRegistered) * 100)
        : 0,
  };

  const reportList = Array.isArray(staffReport?.staff)
    ? staffReport.staff
    : [];
  const overviewStaff = Array.isArray(overview?.staffCompletions)
    ? overview.staffCompletions
    : [];

  const staffCompletions =
    reportList.length > 0
      ? reportList.map((person) => {
          const stageLabel =
            (person.assignedStages || [])
              .map((st) => `${String(st.order).padStart(2, "0")} ${st.name}`)
              .join(", ") || "Unassigned";
          const totalCount = (person.completions || []).reduce(
            (sum, item) => sum + Number(item.count || 0),
            0,
          );
          return {
            id: person.staffId,
            name: person.name,
            stageId: person.assignedStages?.[0]?.order ?? 0,
            stageLabel,
            completions: totalCount,
            corrections: Number(person.corrections || 0),
            lastActivityLabel: person.lastActivityAt
              ? formatIstDateTime(person.lastActivityAt)
              : "No activity",
          };
        })
      : overviewStaff.map((person) => ({
          id: person.staffId,
          name: person.name,
          stageId: person.stageOrders?.[0] ?? 0,
          stageLabel:
            (person.stageOrders || [])
              .map((ord) => `${String(ord).padStart(2, "0")} ${stageNameMap.get(ord) || ""}`.trim())
              .join(", ") || "Unassigned",
          completions: Number(person.completions || 0),
          corrections: Number(person.corrections || 0),
          lastActivityLabel: "—",
        }));

  const rawRecent = Array.isArray(overview?.recentActivity)
    ? overview.recentActivity
    : [];

  const recentActivity = rawRecent.map((entry, idx) => ({
    id: `${entry.time || "t"}-${entry.trackingId}-${entry.action}-${idx}`,
    action: entry.action,
    stageId: entry.stageOrder,
    stageName: entry.stageOrder
      ? stageNameMap.get(entry.stageOrder) || `Step ${entry.stageOrder}`
      : "",
    trackingId: entry.trackingId,
    performedBy: entry.staffName,
    timestampLabel: formatIstDateTime(entry.time),
    reason: entry.reason || null,
    referenceNumber: entry.referenceNumber || null,
  }));

  return {
    kpis: {
      totalStudents: Number(overview?.registeredStudents || 0),
      journeysStarted: Number(overview?.journeysStarted || 0),
      notStarted: Number(overview?.notStarted || 0),
      inProgressCount: Number(overview?.inProgress || 0),
      completedCount: Number(overview?.completed || 0),
      correctionsLogged: Number(overview?.correctionsLogged || 0),
    },
    busiestStage,
    pipelineStages,
    departmentRows,
    totalsRow,
    staffCompletions,
    recentActivity,
  };
}

export function useAdminOverview() {
  const { token, user } = useAuth();
  const isAdminAuthenticated = Boolean(token && user && user.role === "ADMIN");

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [forbidden, setForbidden] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);

  const hasLoadedRef = useRef(false);
  const controllerRef = useRef(null);
  const seqRef = useRef(0);

  useEffect(() => {
    if (!isAdminAuthenticated) {
      controllerRef.current?.abort();
      hasLoadedRef.current = false;
      setData(null);
      setError("");
      setForbidden(false);
      setReconnecting(false);
      setLoading(false);
    }
  }, [isAdminAuthenticated]);

  const loadOverview = useCallback(
    async ({ background = false } = {}) => {
      if (!isAdminAuthenticated) return false;

      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;
      const seq = ++seqRef.current;

      if (!background && !hasLoadedRef.current) {
        setLoading(true);
      }
      if (!background) {
        setError("");
        setForbidden(false);
      }

      try {
        const [overviewRes, staffReportRes] = await Promise.all([
          fetchAdminOverviewRequest({ signal: controller.signal }),
          fetchAdminStaffReportRequest({ signal: controller.signal }),
        ]);

        if (seq !== seqRef.current) return true;

        hasLoadedRef.current = true;
        setData(mapOverviewData(overviewRes, staffReportRes));
        setError("");
        setForbidden(false);
        setReconnecting(false);
        return true;
      } catch (err) {
        if (err?.name === "AbortError" || seq !== seqRef.current) {
          return true;
        }
        if (err?.status === 401) {
          setData(null);
          return false;
        }
        if (err?.status === 403) {
          setForbidden(true);
          setError(
            err?.message ||
              "You do not have administrator access to view admission overview metrics.",
          );
          setReconnecting(false);
          return false;
        }
        if (hasLoadedRef.current) {
          setReconnecting(true);
        } else {
          setError(err?.message || "Could not load admission overview.");
        }
        return true;
      } finally {
        if (seq === seqRef.current) {
          setLoading(false);
        }
      }
    },
    [isAdminAuthenticated],
  );

  useEffect(() => {
    if (!isAdminAuthenticated) return undefined;
    loadOverview({ background: false });
    return () => controllerRef.current?.abort();
  }, [isAdminAuthenticated, loadOverview]);

  useAdminPolling({
    enabled: isAdminAuthenticated && !forbidden,
    intervalMs: 30000,
    onPoll: () => loadOverview({ background: true }),
  });

  const retry = useCallback(() => {
    hasLoadedRef.current = false;
    loadOverview({ background: false });
  }, [loadOverview]);

  return {
    data,
    loading,
    error,
    forbidden,
    reconnecting,
    retry,
  };
}
