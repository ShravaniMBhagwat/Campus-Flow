import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useToast } from "../components/ui/Toast.jsx";
import {
  fetchStudentJourneyRequest,
  getStoredStudentToken,
  setStoredStudentToken,
  setStudentUnauthorizedHandler,
} from "../lib/api.js";

const BASE_POLL_MS = 15000;
const JITTER_MS = 3000;
const MAX_BACKOFF_MS = 60000;
const COMPLETED_POLL_MS = 60000;

function formatIstTime(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

function isUnconfirmedText(value) {
  const normalized = String(value || "").trim().toLowerCase();
  return !normalized || normalized === "to be confirmed";
}

function deriveFloorCode(order, location) {
  const text = String(location || "").toLowerCase();
  if (text.includes("ground")) return "G";
  if (text.includes("third")) return "3";
  if (text.includes("second")) return "2";
  if (text.includes("first")) return "1";
  if (order === 3 || order === 5) return "DEPT";
  return "TBC";
}

function normalizeJourneyPayload(payload) {
  if (!payload) return null;

  const isCompleted = payload.status === "COMPLETED";
  const currentOrder = isCompleted ? 10 : payload.currentStageOrder || 1;
  const stages = (payload.stages || []).map((st) => {
    const status =
      st.status === "COMPLETED"
        ? "done"
        : st.status === "PENDING"
          ? "current"
          : "locked";

    let sublabel = "";
    if (status === "done") {
      const formatted = formatIstTime(st.completedAt);
      sublabel = formatted ? `Completed at ${formatted}` : "Completed";
    } else if (status === "current") {
      sublabel = "Waiting for staff confirmation";
    } else {
      sublabel = `Unlocks after Step ${st.order - 1}`;
    }

    return {
      id: st.order,
      code: String(st.order).padStart(2, "0"),
      name: st.name,
      label: st.name,
      status,
      sublabel,
      location: st.location,
      instructions: st.instructions,
    };
  });

  let activeStage = null;
  if (!isCompleted) {
    const rawActive =
      stages.find((s) => s.status === "current") || stages[0] || null;
    if (rawActive) {
      const locMissing = isUnconfirmedText(rawActive.location);
      const instrMissing = isUnconfirmedText(rawActive.instructions);
      const floorDisplay = locMissing
        ? rawActive.id === 3 || rawActive.id === 5
          ? `${payload.student.departmentName} Department`
          : "Location to be confirmed"
        : rawActive.location;

      const directionParts = [];
      if (!locMissing) directionParts.push(rawActive.location);
      if (!instrMissing) directionParts.push(rawActive.instructions);

      activeStage = {
        order: rawActive.id,
        code: rawActive.code,
        name: rawActive.name,
        floorCode: deriveFloorCode(rawActive.id, rawActive.location),
        floorDisplay,
        directionText: directionParts.join(". "),
        unconfirmedNote:
          locMissing || instrMissing
            ? "Directions will be given at the Reception desk."
            : "",
        step3Note:
          rawActive.id === 3
            ? "Keep your original documents and required photocopies ready."
            : "",
      };
    }
  }

  return {
    student: {
      name: payload.student?.name || "",
      course: payload.student?.course || "",
      departmentName: payload.student?.departmentName || "",
      categoryName: payload.categoryName ?? payload.student?.categoryName ?? null,
      admissionCategory:
        payload.admissionCategory ?? payload.student?.admissionCategory ?? null,
      gender: payload.gender ?? payload.student?.gender ?? null,
      meritNo: payload.meritNo ?? payload.student?.meritNo ?? null,
      meritPercent: payload.meritPercent ?? payload.student?.meritPercent ?? null,
      admissionRound:
        payload.admissionRound ?? payload.student?.admissionRound ?? null,
      trackingId: payload.trackingId || "",
    },
    feeSummary: payload.feeSummary || null,
    categoryConfirmed: Boolean(payload.categoryConfirmed),
    documents: payload.documents || null,
    completed: isCompleted,
    currentStageOrder: currentOrder,
    activeStage,
    stages,
    coordinatorPhone: payload.coordinatorPhone || null,
  };
}

function getNextDelayMs(isCompleted, failureCount) {
  if (failureCount > 0) {
    return Math.min(MAX_BACKOFF_MS, BASE_POLL_MS * Math.pow(2, failureCount));
  }
  if (isCompleted) {
    return COMPLETED_POLL_MS;
  }
  const jitter = Math.round((Math.random() * 2 - 1) * JITTER_MS);
  return BASE_POLL_MS + jitter;
}

/**
 * Live API-backed data-provider hook for /journey.
 * Polls GET /api/student/journey with jitter, exponential backoff on failure,
 * 60s cadence once completed, pause-on-hidden, visibility resume, and abort cleanup.
 */
export function useStudentJourney() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const hasToken = Boolean(getStoredStudentToken());
  const [journey, setJourney] = useState(null);
  const [loading, setLoading] = useState(hasToken);
  const [error, setError] = useState(null);
  const [reconnecting, setReconnecting] = useState(false);
  const [flashKey, setFlashKey] = useState(0);
  const [statusAnnouncement, setStatusAnnouncement] = useState("");

  const mountedRef = useRef(true);
  const stoppedRef = useRef(!hasToken);
  const timerRef = useRef(null);
  const abortRef = useRef(null);
  const failCountRef = useRef(0);
  const journeyRef = useRef(null);

  const handleUnauthorized = useCallback(() => {
    stoppedRef.current = true;
    clearTimeout(timerRef.current);
    abortRef.current?.abort();
    setStoredStudentToken(null);
    if (mountedRef.current) {
      navigate("/", {
        replace: true,
        state: {
          fromUnauthorized: true,
        },
      });
    }
  }, [navigate]);

  useEffect(() => {
    setStudentUnauthorizedHandler(handleUnauthorized);
    return () => setStudentUnauthorizedHandler(null);
  }, [handleUnauthorized]);

  const scheduleNextRef = useRef(null);

  const loadJourney = useCallback(
    async ({ isManualRetry = false } = {}) => {
      if (stoppedRef.current || !mountedRef.current) return;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (isManualRetry && !journeyRef.current) {
        setLoading(true);
        setError(null);
      }

      try {
        const raw = await fetchStudentJourneyRequest({
          signal: controller.signal,
        });
        if (!mountedRef.current || controller.signal.aborted || stoppedRef.current) {
          return;
        }

        const nextData = normalizeJourneyPayload(raw);
        const prevData = journeyRef.current;

        if (prevData) {
          const prevOrder = prevData.currentStageOrder;
          const nextOrder = nextData.currentStageOrder;
          const newlyCompleted = !prevData.completed && nextData.completed;
          const stepAdvanced = nextOrder > prevOrder;

          if (newlyCompleted || stepAdvanced) {
            const confirmedStep = newlyCompleted ? 10 : nextOrder - 1;
            setFlashKey((k) => k + 1);
            setStatusAnnouncement(
              newlyCompleted
                ? "Step 10 confirmed by staff. Admission complete."
                : `Step ${confirmedStep} confirmed by staff. Current stage is Step ${nextOrder}.`,
            );
            showToast({
              variant: "success",
              title: `Step ${confirmedStep} confirmed by staff`,
              message: newlyCompleted
                ? "Admission complete. You have collected your Institute ID Card."
                : `Current stage: Step ${nextOrder} (${nextData.activeStage?.name || ""}).`,
            });
          }
        }

        failCountRef.current = 0;
        journeyRef.current = nextData;
        setJourney(nextData);
        setLoading(false);
        setError(null);
        setReconnecting(false);

        if (!document.hidden && !stoppedRef.current) {
          scheduleNextRef.current?.(nextData.completed, 0);
        }
      } catch (err) {
        if (err?.name === "AbortError" || !mountedRef.current) return;

        if (err?.status === 401) {
          // 401 clears session via unauthorized handler and stops polling completely.
          stoppedRef.current = true;
          clearTimeout(timerRef.current);
          return;
        }

        failCountRef.current += 1;
        setLoading(false);

        if (journeyRef.current) {
          setReconnecting(true);
        } else {
          setError(err?.message || "We could not load your progress.");
        }

        if (!document.hidden && !stoppedRef.current) {
          scheduleNextRef.current?.(
            journeyRef.current?.completed || false,
            failCountRef.current,
          );
        }
      }
    },
    [showToast],
  );

  scheduleNextRef.current = (isCompleted, failureCount) => {
    clearTimeout(timerRef.current);
    if (stoppedRef.current || document.hidden) return;
    const delay = getNextDelayMs(isCompleted, failureCount);
    timerRef.current = setTimeout(() => {
      loadJourney();
    }, delay);
  };

  useEffect(() => {
    mountedRef.current = true;
    if (!getStoredStudentToken()) {
      stoppedRef.current = true;
      setLoading(false);
      return () => {
        mountedRef.current = false;
      };
    }

    stoppedRef.current = false;
    loadJourney();

    function handleVisibilityChange() {
      if (stoppedRef.current) return;
      if (document.hidden) {
        clearTimeout(timerRef.current);
      } else {
        loadJourney();
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      mountedRef.current = false;
      clearTimeout(timerRef.current);
      abortRef.current?.abort();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [loadJourney]);

  const signOut = useCallback(() => {
    stoppedRef.current = true;
    clearTimeout(timerRef.current);
    abortRef.current?.abort();
    setStoredStudentToken(null);
    navigate("/", { replace: true });
  }, [navigate]);

  const retry = useCallback(() => {
    failCountRef.current = 0;
    loadJourney({ isManualRetry: true });
  }, [loadJourney]);

  return {
    hasToken,
    journey,
    loading,
    error,
    reconnecting,
    flashKey,
    statusAnnouncement,
    retry,
    signOut,
  };
}
