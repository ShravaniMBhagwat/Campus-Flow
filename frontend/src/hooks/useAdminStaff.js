import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import {
  createAdminStaffRequest,
  fetchAdminDepartmentsRequest,
  fetchAdminManageStagesRequest,
  fetchAdminStaffListRequest,
  resetAdminStaffPasswordRequest,
  updateAdminStaffRequest,
  updateAdminStaffStatusRequest,
} from "../lib/api.js";
import { formatIstDateTime } from "../lib/staffFormatters.js";
import { useAdminPolling } from "./useAdminPolling.js";

function computeUncoveredStages(stages, users) {
  const activeStageIds = new Set();
  for (const u of users) {
    if (u.role === "STAFF" && u.isActive) {
      for (const st of u.stages || []) {
        activeStageIds.add(st.id);
      }
    }
  }
  return stages
    .filter((st) => !activeStageIds.has(st.id))
    .map((st) => ({
      stageOrder: st.order,
      stageName: st.name,
      message: `Step ${st.order} (${st.name}) currently has no active staff assigned.`,
    }));
}

export function useAdminStaff({ pausePolling = false } = {}) {
  const { token, user, logout } = useAuth();
  const isAdminAuthenticated = Boolean(token && user && user.role === "ADMIN");

  const [users, setUsers] = useState([]);
  const [stages, setStages] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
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
      setUsers([]);
      setStages([]);
      setDepartments([]);
      setError("");
      setForbidden(false);
      setReconnecting(false);
      setLoading(false);
    }
  }, [isAdminAuthenticated]);

  const loadAll = useCallback(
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
        const [staffRes, stagesRes, deptsRes] = await Promise.all([
          fetchAdminStaffListRequest({ signal: controller.signal }),
          fetchAdminManageStagesRequest({ signal: controller.signal }),
          fetchAdminDepartmentsRequest({ signal: controller.signal }),
        ]);

        if (seq !== seqRef.current) return true;

        hasLoadedRef.current = true;
        setUsers(Array.isArray(staffRes?.users) ? staffRes.users : []);
        setStages(Array.isArray(stagesRes?.stages) ? stagesRes.stages : []);
        setDepartments(
          Array.isArray(deptsRes?.departments) ? deptsRes.departments : [],
        );
        setError("");
        setForbidden(false);
        setReconnecting(false);
        return true;
      } catch (err) {
        if (err?.name === "AbortError" || seq !== seqRef.current) {
          return true;
        }
        if (err?.status === 401) {
          setUsers([]);
          return false;
        }
        if (err?.status === 403) {
          setForbidden(true);
          setError(
            err?.message ||
              "You do not have administrator access to manage staff accounts.",
          );
          setReconnecting(false);
          return false;
        }
        if (hasLoadedRef.current) {
          setReconnecting(true);
        } else {
          setError(err?.message || "Could not load staff accounts.");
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
    loadAll({ background: false });
    return () => controllerRef.current?.abort();
  }, [isAdminAuthenticated, loadAll]);

  useAdminPolling({
    enabled: isAdminAuthenticated && !forbidden && !pausePolling,
    intervalMs: 30000,
    onPoll: () => loadAll({ background: true }),
  });

  const uncoveredWarnings = useMemo(
    () => computeUncoveredStages(stages, users),
    [stages, users],
  );

  const mappedUsers = useMemo(
    () =>
      users.map((entry) => ({
        ...entry,
        createdAtLabel: formatIstDateTime(entry.createdAt),
        departmentName: entry.department?.name || "All / Unassigned",
        stageLabel:
          (entry.stages || [])
            .map((st) => `Step ${st.order}: ${st.name}`)
            .join(", ") || "None",
      })),
    [users],
  );

  const createStaff = useCallback(
    async (payload) => {
      setSaving(true);
      try {
        const res = await createAdminStaffRequest(payload);
        await loadAll({ background: true });
        return {
          ok: true,
          user: res?.user,
          warnings: res?.warnings || [],
        };
      } catch (err) {
        return {
          ok: false,
          code: err?.code,
          message: err?.message || "Could not create staff account.",
        };
      } finally {
        setSaving(false);
      }
    },
    [loadAll],
  );

  const updateStaff = useCallback(
    async (userId, payload) => {
      setSaving(true);
      try {
        const res = await updateAdminStaffRequest(userId, payload);
        await loadAll({ background: true });
        return {
          ok: true,
          user: res?.user,
          warnings: res?.warnings || [],
        };
      } catch (err) {
        return {
          ok: false,
          code: err?.code,
          message: err?.message || "Could not update staff account.",
        };
      } finally {
        setSaving(false);
      }
    },
    [loadAll],
  );

  const resetPassword = useCallback(
    async (userId, password) => {
      setSaving(true);
      try {
        await resetAdminStaffPasswordRequest(userId, password);
        if (user?.id && userId === user.id) {
          // If an admin ever resets their own password, end session cleanly.
          logout();
          return { ok: true, selfReset: true };
        }
        await loadAll({ background: true });
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          code: err?.code,
          message: err?.message || "Could not reset password.",
        };
      } finally {
        setSaving(false);
      }
    },
    [loadAll, logout, user?.id],
  );

  const updateStatus = useCallback(
    async (userId, isActive) => {
      setSaving(true);
      try {
        const res = await updateAdminStaffStatusRequest(userId, isActive);
        if (!isActive && user?.id && userId === user.id) {
          logout();
          return { ok: true, selfDeactivated: true };
        }
        await loadAll({ background: true });
        return {
          ok: true,
          user: res?.user,
          warnings: res?.warnings || [],
        };
      } catch (err) {
        return {
          ok: false,
          code: err?.code,
          message: err?.message || "Could not update account status.",
        };
      } finally {
        setSaving(false);
      }
    },
    [loadAll, logout, user?.id],
  );

  const retry = useCallback(() => {
    hasLoadedRef.current = false;
    loadAll({ background: false });
  }, [loadAll]);

  return {
    users: mappedUsers,
    stages,
    departments,
    uncoveredWarnings,
    loading,
    saving,
    error,
    forbidden,
    reconnecting,
    createStaff,
    updateStaff,
    resetPassword,
    updateStatus,
    retry,
  };
}
