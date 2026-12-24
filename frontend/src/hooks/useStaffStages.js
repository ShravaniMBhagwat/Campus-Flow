import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import {
  fetchStaffDepartmentsRequest,
  fetchStaffStagesRequest,
} from "../lib/api.js";
import { getStageFloorMeta } from "../lib/staffFormatters.js";

export function useStaffStages() {
  const { token, user } = useAuth();
  const isStaffAuthenticated = Boolean(token && user && user.role === "STAFF");

  const [stages, setStages] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [selectedStageId, setSelectedStageId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    // Clear all staff metadata immediately on sign-out or 401.
    if (!isStaffAuthenticated) {
      setStages([]);
      setDepartments([]);
      setSelectedStageId(null);
      setError("");
      setLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError("");

    Promise.all([
      fetchStaffStagesRequest({ signal: controller.signal }),
      fetchStaffDepartmentsRequest({ signal: controller.signal }),
    ])
      .then(([stagesRes, deptsRes]) => {
        if (!active) return;
        const nextStages = Array.isArray(stagesRes?.stages)
          ? stagesRes.stages
          : [];
        const nextDepts = Array.isArray(deptsRes?.departments)
          ? deptsRes.departments
          : [];
        setStages(nextStages);
        setDepartments(nextDepts);
        setSelectedStageId((prev) => {
          if (prev !== null && nextStages.some((s) => s.id === prev)) {
            return prev;
          }
          return nextStages[0]?.id ?? null;
        });
      })
      .catch((err) => {
        if (!active || err?.name === "AbortError") return;
        setError(err?.message || "Could not load your assigned stages.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [isStaffAuthenticated, reloadNonce]);

  const activeStage = useMemo(() => {
    const raw = stages.find((s) => s.id === selectedStageId) || stages[0] || null;
    if (!raw) return null;
    const floorMeta = getStageFloorMeta(raw.order);
    return {
      id: raw.id,
      order: raw.order,
      name: raw.name,
      fullName: raw.name,
      requiresReference: Boolean(raw.requiresReference),
      referenceLabel: raw.referenceLabel || "",
      floorCode: floorMeta.floorCode,
      locationLabel: floorMeta.locationLabel,
    };
  }, [stages, selectedStageId]);

  const canChangeCategoryAnywhere = useMemo(
    () => stages.some((s) => s.order === 1 || s.order === 3),
    [stages],
  );

  const canEditFeeCategoryAnywhere = useMemo(
    () => stages.some((s) => s.order === 7),
    [stages],
  );

  const retry = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  return {
    stages,
    departments,
    selectedStageId,
    setSelectedStageId,
    activeStage,
    canChangeCategoryAnywhere,
    canEditFeeCategoryAnywhere,
    loading,
    error,
    retry,
  };
}
