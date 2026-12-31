import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import {
  completeStaffStageRequest,
  correctStaffStageRequest,
  fetchStaffCategoriesRequest,
  fetchStaffFeeCategoriesRequest,
  fetchStaffJourneyRequest,
  submitStage3DocumentsRequest,
  updateJourneyCategoryRequest,
  updateJourneyFeeCategoryRequest,
} from "../lib/api.js";
import { formatIstDateTime } from "../lib/staffFormatters.js";

function isNetworkOrTimeoutError(err) {
  return (
    err?.status === 0 ||
    err?.code === "NETWORK_ERROR" ||
    err?.name === "AbortError"
  );
}

export function useStaffJourney({
  canLoadCategories = false,
  canLoadFeeCategories = false,
  onStudentUnavailable,
  onRefreshQueue,
} = {}) {
  const { token, user } = useAuth();
  const isStaffAuthenticated = Boolean(token && user && user.role === "STAFF");

  const [selectedTrackingId, setSelectedTrackingId] = useState(null);
  const [rawJourney, setRawJourney] = useState(null);
  const [categories, setCategories] = useState([]);
  const [feeCategories, setFeeCategories] = useState([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const detailControllerRef = useRef(null);
  const selectedTrackingIdRef = useRef(selectedTrackingId);
  selectedTrackingIdRef.current = selectedTrackingId;

  const onUnavailableRef = useRef(onStudentUnavailable);
  onUnavailableRef.current = onStudentUnavailable;
  const onRefreshQueueRef = useRef(onRefreshQueue);
  onRefreshQueueRef.current = onRefreshQueue;

  // Clear every piece of student/journey data from memory on sign-out or 401.
  useEffect(() => {
    if (!isStaffAuthenticated) {
      detailControllerRef.current?.abort();
      setSelectedTrackingId(null);
      setRawJourney(null);
      setCategories([]);
      setFeeCategories([]);
      setLoadingDetail(false);
      setDetailError("");
      setSubmitting(false);
    }
  }, [isStaffAuthenticated]);

  // Load real admission categories only when staff member handles Step 1 or Step 3.
  useEffect(() => {
    if (!isStaffAuthenticated || !canLoadCategories) {
      setCategories([]);
      return undefined;
    }

    const controller = new AbortController();
    let active = true;

    fetchStaffCategoriesRequest({ signal: controller.signal })
      .then((res) => {
        if (!active) return;
        setCategories(Array.isArray(res?.categories) ? res.categories : []);
      })
      .catch(() => {
        // Non-blocking: category control will remain disabled if categories fail to load.
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [isStaffAuthenticated, canLoadCategories]);

  // Load active fee categories only when staff member handles Step 7.
  useEffect(() => {
    if (!isStaffAuthenticated || !canLoadFeeCategories) {
      setFeeCategories([]);
      return undefined;
    }

    const controller = new AbortController();
    let active = true;

    fetchStaffFeeCategoriesRequest({ signal: controller.signal })
      .then((res) => {
        if (!active) return;
        setFeeCategories(Array.isArray(res?.feeCategories) ? res.feeCategories : []);
      })
      .catch(() => {
        // Non-blocking fallback.
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [isStaffAuthenticated, canLoadFeeCategories]);

  const loadJourney = useCallback(
    async (trackingId, { silent = false } = {}) => {
      if (!isStaffAuthenticated || !trackingId) return null;

      detailControllerRef.current?.abort();
      const controller = new AbortController();
      detailControllerRef.current = controller;

      if (!silent) {
        setLoadingDetail(true);
        setDetailError("");
      }

      try {
        const data = await fetchStaffJourneyRequest(trackingId, {
          signal: controller.signal,
        });
        if (selectedTrackingIdRef.current !== trackingId) return null;
        setRawJourney(data);
        setDetailError("");
        return data;
      } catch (err) {
        if (err?.name === "AbortError") return null;
        if (err?.status === 401) {
          setSelectedTrackingId(null);
          setRawJourney(null);
          return null;
        }
        if (err?.status === 403 || err?.status === 404) {
          setSelectedTrackingId(null);
          setRawJourney(null);
          setDetailError("");
          onUnavailableRef.current?.("This student is no longer at your stage.");
          onRefreshQueueRef.current?.();
          return null;
        }
        if (!silent) {
          setDetailError(err?.message || "Could not load student journey details.");
        }
        return null;
      } finally {
        if (!silent && selectedTrackingIdRef.current === trackingId) {
          setLoadingDetail(false);
        }
      }
    },
    [isStaffAuthenticated],
  );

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
    detailControllerRef.current?.abort();
    setSelectedTrackingId(null);
    setRawJourney(null);
    setDetailError("");
  }, []);

  const refreshOpenJourney = useCallback(() => {
    const id = selectedTrackingIdRef.current;
    if (!id || !isStaffAuthenticated) return Promise.resolve(null);
    return loadJourney(id, { silent: true });
  }, [isStaffAuthenticated, loadJourney]);

  const completeStage = useCallback(
    async ({ trackingId, stageId, stageOrder, referenceNumber }) => {
      setSubmitting(true);
      try {
        await completeStaffStageRequest({
          trackingId,
          stageId,
          referenceNumber,
        });
        await onRefreshQueueRef.current?.();
        await loadJourney(trackingId, { silent: true });
        return { ok: true };
      } catch (err) {
        if (err?.status === 401) {
          return { ok: false, unauthorized: true };
        }
        if (err?.status === 409) {
          await Promise.all([
            onRefreshQueueRef.current?.(),
            loadJourney(trackingId, { silent: true }),
          ]);
          return {
            ok: false,
            uncertain: err?.code === "STAGE_NOT_COMPLETED",
            message:
              err?.code === "STAGE_NOT_COMPLETED"
                ? "This stage is no longer completed. Showing the latest status."
                : err?.message || "Could not reset this stage.",
          };
        }
        if (err?.status === 409) {
          await Promise.all([
            onRefreshQueueRef.current?.(),
            loadJourney(trackingId, { silent: true }),
          ]);
          return {
            ok: false,
            alreadyUpdated: err?.code === "STAGE_NOT_PENDING" || err?.code === "PREVIOUS_STAGE_INCOMPLETE",
            message:
              err?.code === "PREVIOUS_STAGE_INCOMPLETE"
                ? "This stage was locked again after an earlier step was reverted."
                : err?.code === "STAGE_NOT_PENDING"
                  ? "This stage was already updated."
                  : err?.message || "Could not complete this stage.",
          };
        }
        if (isNetworkOrTimeoutError(err)) {
          // Never report failure immediately on network/timeout: refetch latest truth first.
          const [refetched] = await Promise.all([
            loadJourney(trackingId, { silent: true }),
            onRefreshQueueRef.current?.(),
          ]);
          const updatedStage = refetched?.stages?.find(
            (s) => s.order === stageOrder,
          );
          if (updatedStage?.status === "COMPLETED") {
            return { ok: true, resolvedViaRefetch: true };
          }
          return {
            ok: false,
            uncertain: true,
            message: "We couldn't confirm that update. Showing the latest status.",
          };
        }
        return {
          ok: false,
          message: err?.message || "Could not complete this stage.",
        };
      } finally {
        setSubmitting(false);
      }
    },
    [loadJourney],
  );

  const correctStage = useCallback(
    async ({ trackingId, stageId, stageOrder, reason }) => {
      setSubmitting(true);
      try {
        const res = await correctStaffStageRequest({
          trackingId,
          stageId,
          reason,
        });
        await Promise.all([
          onRefreshQueueRef.current?.(),
          loadJourney(trackingId, { silent: true }),
        ]);
        return { ok: true, lockedStageOrders: res?.lockedStageOrders || [] };
      } catch (err) {
        if (err?.status === 401) {
          return { ok: false, unauthorized: true };
        }
        if (err?.status === 409) {
          await Promise.all([
            onRefreshQueueRef.current?.(),
            loadJourney(trackingId, { silent: true }),
          ]);
          return {
            ok: false,
            uncertain: err?.code === "STAGE_NOT_COMPLETED",
            message:
              err?.code === "STAGE_NOT_COMPLETED"
                ? "This stage is no longer completed. Showing the latest status."
                : err?.message || "Could not reset this stage.",
          };
        }
        if (isNetworkOrTimeoutError(err)) {
          const [refetched] = await Promise.all([
            loadJourney(trackingId, { silent: true }),
            onRefreshQueueRef.current?.(),
          ]);
          const updatedStage = refetched?.stages?.find(
            (s) => s.order === stageOrder,
          );
          if (updatedStage?.status === "PENDING") {
            return { ok: true, lockedStageOrders: [], resolvedViaRefetch: true };
          }
          return {
            ok: false,
            uncertain: true,
            message: "We couldn't confirm that update. Showing the latest status.",
          };
        }
        return {
          ok: false,
          message: err?.message || "Could not reset this stage.",
        };
      } finally {
        setSubmitting(false);
      }
    },
    [loadJourney],
  );

  const updateCategory = useCallback(
    async ({ trackingId, categoryId, categoryName }) => {
      setSubmitting(true);
      try {
        const res = await updateJourneyCategoryRequest({
          trackingId,
          categoryId,
        });
        await loadJourney(trackingId, { silent: true });
        return {
          ok: true,
          changed: Boolean(res?.changed),
          categoryName: res?.category?.name || categoryName,
        };
      } catch (err) {
        if (err?.status === 401) {
          return { ok: false, unauthorized: true };
        }
        if (err?.status === 409) {
          await Promise.all([
            onRefreshQueueRef.current?.(),
            loadJourney(trackingId, { silent: true }),
          ]);
          return {
            ok: false,
            uncertain: err?.code === "STAGE_NOT_COMPLETED",
            message:
              err?.code === "STAGE_NOT_COMPLETED"
                ? "This stage is no longer completed. Showing the latest status."
                : err?.message || "Could not reset this stage.",
          };
        }
        if (isNetworkOrTimeoutError(err)) {
          const [refetched] = await Promise.all([
            loadJourney(trackingId, { silent: true }),
            onRefreshQueueRef.current?.(),
          ]);
          if (refetched && refetched.categoryName === categoryName) {
            return {
              ok: true,
              changed: true,
              categoryName: refetched.categoryName,
              resolvedViaRefetch: true,
            };
          }
          return {
            ok: false,
            uncertain: true,
            message: "We couldn't confirm that update. Showing the latest status.",
          };
        }
        return {
          ok: false,
          message: err?.message || "Could not update category.",
        };
      } finally {
        setSubmitting(false);
      }
    },
    [loadJourney],
  );

  const updateFeeCategory = useCallback(
    async ({ trackingId, feeCategoryId, feeCategoryName }) => {
      setSubmitting(true);
      try {
        const res = await updateJourneyFeeCategoryRequest({
          trackingId,
          feeCategoryId,
        });
        await loadJourney(trackingId, { silent: true });
        return {
          ok: true,
          changed: Boolean(res?.changed),
          feeCategoryName: res?.feeCategory?.name || feeCategoryName,
        };
      } catch (err) {
        if (err?.status === 401) {
          return { ok: false, unauthorized: true };
        }
        if (err?.status === 409) {
          await Promise.all([
            onRefreshQueueRef.current?.(),
            loadJourney(trackingId, { silent: true }),
          ]);
        }
        if (isNetworkOrTimeoutError(err)) {
          const [refetched] = await Promise.all([
            loadJourney(trackingId, { silent: true }),
            onRefreshQueueRef.current?.(),
          ]);
          if (refetched && refetched.feeCategoryName === feeCategoryName) {
            return {
              ok: true,
              changed: true,
              feeCategoryName: refetched.feeCategoryName,
              resolvedViaRefetch: true,
            };
          }
          return {
            ok: false,
            uncertain: true,
            message: "We couldn't confirm that update. Showing the latest status.",
          };
        }
        return {
          ok: false,
          message: err?.message || "Could not update fee category.",
        };
      } finally {
        setSubmitting(false);
      }
    },
    [loadJourney],
  );

  const submitDocumentSubmission = useCallback(
    async ({ trackingId, categoryId, items }) => {
      setSubmitting(true);
      try {
        const res = await submitStage3DocumentsRequest({
          trackingId,
          categoryId,
          items,
        });
        await loadJourney(trackingId, { silent: true });
        return {
          ok: true,
          documentSubmission: res?.documentSubmission || null,
        };
      } catch (err) {
        if (err?.status === 401) {
          return { ok: false, unauthorized: true };
        }
        if (err?.status === 409) {
          await loadJourney(trackingId, { silent: true });
          return {
            ok: false,
            alreadySubmitted: true,
            message:
              err?.message ||
              "Final document submission has already been saved and locked.",
          };
        }
        if (isNetworkOrTimeoutError(err)) {
          const [refetched] = await Promise.all([
            loadJourney(trackingId, { silent: true }),
            onRefreshQueueRef.current?.(),
          ]);
          if (refetched?.documentSubmission) {
            return {
              ok: true,
              documentSubmission: refetched.documentSubmission,
              resolvedViaRefetch: true,
            };
          }
          return {
            ok: false,
            uncertain: true,
            message: "We couldn't confirm that update. Showing the latest status.",
          };
        }
        return {
          ok: false,
          message: err?.message || "Could not save final document submission.",
        };
      } finally {
        setSubmitting(false);
      }
    },
    [loadJourney],
  );

  const viewModel = useMemo(() => {
    if (!rawJourney) {
      return {
        student: null,
        journey: null,
        history: [],
        documents: null,
      };
    }

    const stages = (rawJourney.stages || []).map((st) => {
      const status =
        st.status === "COMPLETED"
          ? "done"
          : st.status === "PENDING"
            ? "current"
            : "locked";

      let sublabel = "";
      if (status === "done") {
        const formatted = formatIstDateTime(st.completedAt);
        const byPart = st.completedByName ? ` by ${st.completedByName}` : "";
        const refPart = st.referenceNumber ? ` · Ref: ${st.referenceNumber}` : "";
        sublabel = `Completed ${formatted}${byPart}${refPart}`;
      } else if (status === "current") {
        sublabel = "Waiting for staff confirmation";
      } else {
        sublabel = `Unlocks after Step ${st.order - 1}`;
      }

      return {
        id: st.order,
        order: st.order,
        code: String(st.order).padStart(2, "0"),
        name: st.name,
        status,
        sublabel,
      };
    });

    const currentStageOrder =
      rawJourney.status === "COMPLETED"
        ? 10
        : (stages.find((s) => s.status === "current")?.order ?? 1);

    const completedStagesCount = stages.filter((s) => s.status === "done").length;

    const student = {
      id: rawJourney.trackingId,
      trackingId: rawJourney.trackingId,
      name: rawJourney.name,
      course: rawJourney.course,
      departmentName: rawJourney.department,
      category: rawJourney.categoryName ?? rawJourney.category ?? null,
      categoryConfirmed: Boolean(rawJourney.categoryConfirmed),
      admissionCategory: rawJourney.admissionCategory ?? null,
      meritNo: rawJourney.meritNo ?? null,
      meritPercent: rawJourney.meritPercent ?? null,
      gender: rawJourney.gender ?? null,
      technical: rawJourney.technical ?? null,
      deptCode: rawJourney.deptCode ?? null,
      feeCategoryId: rawJourney.feeCategoryId ?? null,
      feeCategoryName: rawJourney.feeCategoryName ?? null,
      feeSummary: rawJourney.feeSummary || null,
      admissionDocuments: Array.isArray(rawJourney.admissionDocuments)
        ? rawJourney.admissionDocuments
        : [],
      documentSubmission: rawJourney.documentSubmission || null,
      capNumber: rawJourney.capNumber,
      admissionRound: rawJourney.admissionRound,
      mobile: rawJourney.mobile,
      email: rawJourney.email,
      status: rawJourney.status,
      currentStage: currentStageOrder,
      completedStagesCount,
    };

    const history = (rawJourney.history || []).map((entry, idx) => ({
      id: `${entry.time || "t"}-${entry.action}-${entry.stageOrder ?? "0"}-${idx}`,
      action: entry.action,
      stageId: entry.stageOrder,
      stageName: entry.stageOrder
        ? stages.find((s) => s.order === entry.stageOrder)?.name || `Step ${entry.stageOrder}`
        : "Category",
      previousStatus: entry.previousValue,
      newStatus: entry.newValue,
      timestampLabel: formatIstDateTime(entry.time),
      performedBy: entry.staffName,
      reason: entry.reason,
      referenceNumber: entry.referenceNumber,
      correctionEventId: entry.correctionEventId,
    }));

    return {
      student,
      journey: { stages },
      history,
      documents: rawJourney.documents || null,
    };
  }, [rawJourney]);

  return {
    selectedTrackingId,
    selectedStudent: viewModel.student,
    selectedStudentJourney: viewModel.journey,
    selectedStudentHistory: viewModel.history,
    selectedDocuments: viewModel.documents,
    categories,
    feeCategories,
    loadingDetail,
    detailError,
    submitting,
    openJourney,
    closeJourney,
    refreshOpenJourney,
    completeStage,
    correctStage,
    updateCategory,
    updateFeeCategory,
    submitDocumentSubmission,
  };
}
