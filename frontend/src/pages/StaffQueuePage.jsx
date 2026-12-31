import { ListChecks } from "lucide-react";
import { useCallback, useMemo, useRef, useState } from "react";
import { StaffQueueView } from "../components/staff/StaffQueueView.jsx";
import { EmptyState } from "../components/ui/EmptyState.jsx";
import { ErrorState } from "../components/ui/ErrorState.jsx";
import { PageHeader } from "../components/ui/PageHeader.jsx";
import { Skeleton } from "../components/ui/Skeleton.jsx";
import { useToast } from "../components/ui/Toast.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { useStaffJourney } from "../hooks/useStaffJourney.js";
import { useStaffQueue } from "../hooks/useStaffQueue.js";
import { useStaffStages } from "../hooks/useStaffStages.js";

export default function StaffQueuePage() {
  useDocumentTitle("Queue");
  const { user } = useAuth();
  const { showToast } = useToast();
  const [dialogError, setDialogError] = useState("");

  const stagesHook = useStaffStages();
  const refreshOpenJourneyRef = useRef(() => {});

  const queueHook = useStaffQueue({
    stageId: stagesHook.activeStage?.id ?? null,
    onPollCycle: () => refreshOpenJourneyRef.current(),
  });

  const handleStudentUnavailable = useCallback(
    (msg) => {
      setDialogError("");
      showToast({
        variant: "info",
        title: "Queue updated",
        message: msg || "This student is no longer at your stage.",
      });
    },
    [showToast],
  );

  const journeyHook = useStaffJourney({
    canLoadCategories: stagesHook.canChangeCategoryAnywhere,
    canLoadFeeCategories: stagesHook.canEditFeeCategoryAnywhere,
    onStudentUnavailable: handleStudentUnavailable,
    onRefreshQueue: queueHook.refreshQueue,
  });

  refreshOpenJourneyRef.current = journeyHook.refreshOpenJourney;

  const activeStage = stagesHook.activeStage;

  const lockPreviewStages = useMemo(() => {
    if (!activeStage || !journeyHook.selectedStudentJourney?.stages) {
      return [];
    }
    return journeyHook.selectedStudentJourney.stages
      .filter((st) => st.order > activeStage.order && st.status === "done")
      .map((st) => st.order);
  }, [activeStage, journeyHook.selectedStudentJourney]);

  const sortOptions = useMemo(
    () => [
      {
        value: "oldest",
        label:
          queueHook.activeTab === "waiting"
            ? "Sort: Waiting longest"
            : "Sort: Completed earliest",
      },
      {
        value: "newest",
        label:
          queueHook.activeTab === "waiting"
            ? "Sort: Most recent"
            : "Sort: Completed latest",
      },
      { value: "trackingId", label: "Sort: Tracking ID" },
    ],
    [queueHook.activeTab],
  );

  const controlledSort = useMemo(() => {
    if (queueHook.sortOrder === "trackingId") {
      return { key: "trackingId", dir: "asc" };
    }
    if (queueHook.sortOrder === "newest") {
      return { key: "stageTime", dir: "desc" };
    }
    return { key: "stageTime", dir: "asc" };
  }, [queueHook.sortOrder]);

  function handleControlledSortChange(nextSort) {
    if (nextSort.key === "trackingId") {
      queueHook.setSortOrder("trackingId");
      return;
    }
    if (nextSort.key === "stageTime") {
      queueHook.setSortOrder(nextSort.dir === "desc" ? "newest" : "oldest");
    }
  }

  function handleStageChange(nextStageId) {
    setDialogError("");
    journeyHook.closeJourney();
    stagesHook.setSelectedStageId(nextStageId);
  }

  function handleTabChange(nextTab) {
    setDialogError("");
    journeyHook.closeJourney();
    queueHook.setActiveTab(nextTab);
  }

  async function handleConfirmComplete(trackingId, referenceNumber) {
    if (!activeStage) return { keepOpen: false };
    setDialogError("");
    const studentName = journeyHook.selectedStudent?.name || trackingId;
    const res = await journeyHook.completeStage({
      trackingId,
      stageId: activeStage.id,
      stageOrder: activeStage.order,
      referenceNumber,
    });

    if (res.unauthorized) return { keepOpen: false };
    if (res.ok) {
      journeyHook.closeJourney();
      showToast({
        variant: "success",
        title: `Step ${activeStage.order} marked complete`,
        message: `${studentName} (${trackingId}) moved to Completed.`,
      });
      return { keepOpen: false };
    }
    if (res.alreadyUpdated || res.uncertain) {
      showToast({
        variant: "info",
        title: "Queue refreshed",
        message: res.message,
      });
      return { keepOpen: false };
    }
    setDialogError(res.message);
    return { keepOpen: true };
  }

  async function handleConfirmCorrect(trackingId, reason) {
    if (!activeStage) return { keepOpen: false };
    setDialogError("");
    const studentName = journeyHook.selectedStudent?.name || trackingId;
    const res = await journeyHook.correctStage({
      trackingId,
      stageId: activeStage.id,
      stageOrder: activeStage.order,
      reason,
    });

    if (res.unauthorized) return { keepOpen: false };
    if (res.ok) {
      journeyHook.closeJourney();
      const lockedNote =
        res.lockedStageOrders?.length > 0
          ? ` Locked stages: ${res.lockedStageOrders.join(", ")}.`
          : "";
      showToast({
        variant: "info",
        title: `Step ${activeStage.order} returned to Waiting`,
        message: `${studentName} (${trackingId}).${lockedNote}`,
      });
      return { keepOpen: false };
    }
    if (res.uncertain) {
      showToast({
        variant: "info",
        title: "Queue refreshed",
        message: res.message,
      });
      return { keepOpen: false };
    }
    setDialogError(res.message);
    return { keepOpen: true };
  }

  async function handleCategorySave(trackingId, categoryId, categoryName) {
    const studentName = journeyHook.selectedStudent?.name || trackingId;
    const res = await journeyHook.updateCategory({
      trackingId,
      categoryId,
      categoryName,
    });

    if (res.unauthorized) return;
    if (res.ok) {
      showToast({
        variant: "info",
        title: res.changed ? "Category updated" : "Category confirmed",
        message: `${studentName}: ${res.categoryName}.`,
      });
      return;
    }
    showToast({
      variant: res.uncertain ? "info" : "error",
      title: res.uncertain ? "Queue refreshed" : "Category update failed",
      message: res.message,
    });
  }

  async function handleFeeCategorySave(trackingId, feeCategoryId, feeCategoryName) {
    const studentName = journeyHook.selectedStudent?.name || trackingId;
    const res = await journeyHook.updateFeeCategory({
      trackingId,
      feeCategoryId,
      feeCategoryName,
    });

    if (res.unauthorized) return;
    if (res.ok) {
      showToast({
        variant: "info",
        title: res.changed ? "Fee category updated" : "Fee category confirmed",
        message: `${studentName}: ${res.feeCategoryName}.`,
      });
      return;
    }
    showToast({
      variant: res.uncertain ? "info" : "error",
      title: res.uncertain ? "Queue refreshed" : "Fee category update failed",
      message: res.message,
    });
  }

  async function handleFinalDocumentSubmission({ trackingId, categoryId, items }) {
    const studentName = journeyHook.selectedStudent?.name || trackingId;
    const res = await journeyHook.submitDocumentSubmission({
      trackingId,
      categoryId,
      items,
    });

    if (res.unauthorized) return { ok: false };
    if (res.ok) {
      showToast({
        variant: "success",
        title: "Documents finalized & locked",
        message: `${studentName}: ${res.documentSubmission?.submittedCount ?? 0} of ${res.documentSubmission?.totalCount ?? 0} submitted. Receipt ready to print.`,
      });
      return { ok: true };
    }
    if (res.alreadySubmitted || res.uncertain) {
      showToast({
        variant: "info",
        title: "Student record refreshed",
        message: res.message,
      });
      return { ok: false, message: res.message };
    }
    return { ok: false, message: res.message };
  }

  if (stagesHook.loading) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Counter Queue"
          description="Loading your assigned verification stages..."
        />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (stagesHook.error) {
    return (
      <div className="space-y-5">
        <PageHeader title="Counter Queue" />
        <ErrorState
          title="Could not load counter queue"
          message={stagesHook.error}
          retryLabel="Try again"
          onRetry={stagesHook.retry}
        />
      </div>
    );
  }

  if (!activeStage) {
    return (
      <div className="space-y-5">
        <PageHeader title="Counter Queue" />
        <EmptyState
          icon={ListChecks}
          title="No stages assigned"
          description="Contact an administrator to assign your counter verification stage."
        />
      </div>
    );
  }

  const canChangeCategory = Boolean(
    stagesHook.canChangeCategoryAnywhere &&
      journeyHook.selectedStudent?.status === "IN_PROGRESS",
  );

  const stage7Progress = journeyHook.selectedStudentJourney?.stages?.find(
    (st) => st.order === 7,
  );
  const canEditFeeCategory = Boolean(
    stagesHook.canEditFeeCategoryAnywhere &&
      activeStage.order === 7 &&
      journeyHook.selectedStudent?.status === "IN_PROGRESS" &&
      stage7Progress?.status === "current",
  );

  return (
    <StaffQueueView
      stages={stagesHook.stages}
      selectedStageId={stagesHook.selectedStageId}
      onStageChange={handleStageChange}
      activeStage={activeStage}
      assignedStaff={{
        name: user?.name || "Counter Staff",
        email: "",
      }}
      departments={stagesHook.departments}
      categories={journeyHook.categories}
      feeCategories={journeyHook.feeCategories}
      activeTab={queueHook.activeTab}
      waitingCount={queueHook.waitingCount}
      completedCount={queueHook.completedCount}
      searchQuery={queueHook.searchInput}
      searchPlaceholder="Search by Tracking ID..."
      departmentFilter={queueHook.departmentFilter}
      sortOrder={queueHook.sortOrder}
      sortOptionsOverride={sortOptions}
      controlledSort={controlledSort}
      onControlledSortChange={handleControlledSortChange}
      page={queueHook.page}
      pageSize={queueHook.pageSize}
      totalRows={queueHook.totalRows}
      totalPages={queueHook.totalPages}
      rows={queueHook.rows}
      selectedRowId={journeyHook.selectedTrackingId}
      selectedStudent={journeyHook.selectedStudent}
      selectedStudentJourney={journeyHook.selectedStudentJourney}
      selectedStudentHistory={journeyHook.selectedStudentHistory}
      selectedDocuments={journeyHook.selectedDocuments}
      canChangeCategory={canChangeCategory}
      canEditFeeCategory={canEditFeeCategory}
      loading={queueHook.loading}
      error={Boolean(queueHook.error)}
      errorMessage={queueHook.error}
      reconnecting={queueHook.reconnecting}
      detailLoading={journeyHook.loadingDetail}
      detailError={journeyHook.detailError}
      submitting={journeyHook.submitting}
      dialogError={dialogError}
      onClearDialogError={() => setDialogError("")}
      lockPreviewStages={lockPreviewStages}
      onTabChange={handleTabChange}
      onSearchChange={queueHook.setSearchInput}
      onDepartmentChange={queueHook.setDepartmentFilter}
      onSortOrderChange={queueHook.setSortOrder}
      onPageChange={queueHook.setPage}
      onSelectStudent={journeyHook.openJourney}
      onCloseStudentPanel={() => {
        setDialogError("");
        journeyHook.closeJourney();
      }}
      onRetry={queueHook.retry}
      onRetryDetail={() => {
        if (journeyHook.selectedTrackingId) {
          journeyHook.openJourney(journeyHook.selectedTrackingId);
        }
      }}
      onCategorySave={handleCategorySave}
      onFeeCategorySave={handleFeeCategorySave}
      onFinalDocumentSubmit={handleFinalDocumentSubmission}
      onConfirmComplete={handleConfirmComplete}
      onConfirmCorrect={handleConfirmCorrect}
    />
  );
}
