import {
  ChevronLeft,
  ChevronRight,
  ListChecks,
} from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "../ui/Button.jsx";
import { DataTable } from "../ui/DataTable.jsx";
import { ErrorState } from "../ui/ErrorState.jsx";
import { FilterBar } from "../ui/FilterBar.jsx";
import { FloorBadge } from "../ui/FloorBadge.jsx";
import { MonoTag } from "../ui/MonoTag.jsx";
import { PageHeader } from "../ui/PageHeader.jsx";
import { Select } from "../ui/Select.jsx";
import { StatusBadge } from "../ui/StatusBadge.jsx";
import {
  ConfirmCompleteDialog,
  CorrectStatusDialog,
} from "./StageActionDialogs.jsx";
import { StudentDetailPanel } from "./StudentDetailPanel.jsx";
import { formatDepartmentLabel } from "../../lib/staffFormatters.js";

export function StaffQueueView({
  stages = [],
  selectedStageId = null,
  onStageChange = null,
  activeStage,
  assignedStaff,
  departments = [],
  categories = [],
  feeCategories = [],
  activeTab,
  waitingCount,
  completedCount,
  searchQuery,
  searchPlaceholder = "Search by Tracking ID or student name...",
  departmentFilter,
  sortOrder,
  sortOptionsOverride = null,
  controlledSort = undefined,
  onControlledSortChange = null,
  page,
  pageSize,
  totalRows,
  totalPages,
  rows = [],
  selectedRowId = null,
  selectedStudent,
  selectedStudentJourney,
  selectedStudentHistory = [],
  selectedDocuments = null,
  canChangeCategory = false,
  canEditFeeCategory = false,
  loading = false,
  error = false,
  errorMessage = "We could not retrieve student records for this verification stage.",
  reconnecting = false,
  detailLoading = false,
  detailError = "",
  submitting = false,
  dialogError = "",
  onClearDialogError = null,
  lockPreviewStages = [],
  onTabChange,
  onSearchChange,
  onDepartmentChange,
  onSortOrderChange,
  onPageChange,
  onSelectStudent,
  onCloseStudentPanel,
  onRetry,
  onRetryDetail,
  onCategorySave,
  onFeeCategorySave,
  onFinalDocumentSubmit,
  onConfirmComplete,
  onConfirmCorrect,
  previewControls = null,
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [correctOpen, setCorrectOpen] = useState(false);
  const lastTriggerRef = useRef(null);

  const stageOrder = activeStage.order ?? activeStage.id;
  const stageHeading = `Step ${stageOrder}, ${
    activeStage.fullName || activeStage.name
  }`;
  const panelOpen = Boolean(selectedRowId || selectedStudent || detailLoading || detailError);
  const effectiveSelectedRowKey = selectedRowId ?? selectedStudent?.id ?? null;

  const departmentOptions = [
    { value: "all", label: "All departments" },
    ...departments.map((dept) => ({
      value: String(dept.id),
      label: formatDepartmentLabel(dept.name, dept.code),
    })),
  ];

  const sortOptions = sortOptionsOverride || [
    {
      value: "time_asc",
      label:
        activeTab === "waiting"
          ? "Sort: Waiting longest"
          : "Sort: Completed earliest",
    },
    {
      value: "time_desc",
      label:
        activeTab === "waiting"
          ? "Sort: Most recent"
          : "Sort: Completed latest",
    },
    { value: "tracking_asc", label: "Sort: Tracking ID" },
    { value: "student_asc", label: "Sort: Student name" },
  ];

  function handleOpenRow(row, event) {
    if (event?.currentTarget) {
      lastTriggerRef.current = event.currentTarget;
    }
    onSelectStudent(row.id);
  }

  function handleClosePanel() {
    onCloseStudentPanel();
    const opener = lastTriggerRef.current;
    if (opener && typeof opener.focus === "function") {
      requestAnimationFrame(() => opener.focus());
    }
  }

  const columns = [
    {
      key: "trackingId",
      label: "Tracking ID",
      sortable: true,
      mono: true,
      render: (row) => (
        <span className="whitespace-nowrap">{row.trackingId}</span>
      ),
    },
    {
      key: "name",
      label: "Student",
      sortable: !onControlledSortChange,
      render: (row) => (
        <div className="min-w-0">
          <p className="font-medium text-ink">{row.name}</p>
          {row.capNumber && (
            <p className="font-mono text-[11px] text-muted">
              {row.capNumber} · {row.admissionRound}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "departmentName",
      label: "Department",
      sortable: !onControlledSortChange,
      render: (row) => (
        <span
          title={formatDepartmentLabel(row.departmentName)}
          className="text-sm text-ink whitespace-nowrap"
        >
          {formatDepartmentLabel(row.departmentName)}
        </span>
      ),
    },
    {
      key: "stageTime",
      label: activeTab === "waiting" ? "Waiting since" : "Completed at",
      sortable: true,
      sortValue: (row) => row.stageTimeMs ?? row.stageTimeMinutes,
      mono: true,
      render: (row) => (
        <span className="whitespace-nowrap">{row.stageTime}</span>
      ),
    },
    {
      key: "stageStatusLabel",
      label: "Status",
      sortable: !onControlledSortChange,
      render: (row) => (
        <StatusBadge
          variant={row.tabStatus === "done" ? "done" : "current"}
          label={row.stageStatusLabel}
        />
      ),
    },
    {
      key: "action",
      label: "Action",
      align: "right",
      render: (row) => (
        <Button
          type="button"
          size="sm"
          variant={effectiveSelectedRowKey === row.id ? "primary" : "secondary"}
          onClick={(e) => handleOpenRow(row, e)}
        >
          Open
        </Button>
      ),
    },
  ];

  const startItem = totalRows === 0 ? 0 : (page - 1) * pageSize + 1;
  const endItem = Math.min(totalRows, page * pageSize);

  return (
    <div className="space-y-5">
      {previewControls}

      <PageHeader
        title={stageHeading}
        description={
          assignedStaff.email
            ? `Counter queue managed by ${assignedStaff.name} (${assignedStaff.email}).`
            : `Counter queue managed by ${assignedStaff.name}.`
        }
        badge={<MonoTag variant="info">COUNTER DESK</MonoTag>}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {stages.length > 1 && onStageChange && (
              <Select
                id="staff-stage-select"
                aria-label="Select assigned stage"
                value={selectedStageId ?? ""}
                onChange={(e) => onStageChange(Number(e.target.value))}
                options={stages.map((st) => ({
                  value: String(st.id),
                  label: `Step ${st.order}: ${st.name}`,
                }))}
                className="max-w-full font-medium"
              />
            )}
            {reconnecting && (
              <MonoTag variant="warn" aria-live="polite">
                Reconnecting...
              </MonoTag>
            )}
            <FloorBadge
              floor={activeStage.floorCode}
              label={activeStage.locationLabel}
            />
          </div>
        }
      />

      {/* Accessible Tabs: Waiting vs Completed */}
      <div
        role="tablist"
        aria-label="Queue status tabs"
        className="flex flex-wrap items-center gap-2 border-b border-border pb-3"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "waiting"}
          onClick={() => onTabChange("waiting")}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-control border px-4 text-sm font-medium transition-colors duration-150 cursor-pointer ${
            activeTab === "waiting"
              ? "border-brand bg-brand text-white"
              : "border-border-strong bg-surface text-ink hover:bg-surface-subtle"
          }`}
        >
          <span>Waiting</span>
          <span
            className={`rounded-tag px-2 py-0.5 font-mono text-xs tabular-nums ${
              activeTab === "waiting"
                ? "bg-white/20 text-white"
                : "bg-locked-bg text-ink"
            }`}
          >
            {waitingCount}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "completed"}
          onClick={() => onTabChange("completed")}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-control border px-4 text-sm font-medium transition-colors duration-150 cursor-pointer ${
            activeTab === "completed"
              ? "border-brand bg-brand text-white"
              : "border-border-strong bg-surface text-ink hover:bg-surface-subtle"
          }`}
        >
          <span>Completed</span>
          <span
            className={`rounded-tag px-2 py-0.5 font-mono text-xs tabular-nums ${
              activeTab === "completed"
                ? "bg-white/20 text-white"
                : "bg-locked-bg text-ink"
            }`}
          >
            {completedCount}
          </span>
        </button>
      </div>

      {/* Filter Bar */}
      <FilterBar
        searchValue={searchQuery}
        onSearchChange={onSearchChange}
        searchLabel="Search by Tracking ID"
        searchPlaceholder={searchPlaceholder}
        selects={[
          {
            id: "staff-queue-department",
            label: "Filter by department",
            value: departmentFilter,
            onChange: onDepartmentChange,
            options: departmentOptions,
          },
          {
            id: "staff-queue-sort",
            label: "Sort queue",
            value: sortOrder,
            onChange: onSortOrderChange,
            options: sortOptions,
          },
        ]}
      />

      {error ? (
        <ErrorState
          title="Could not load counter queue"
          message={errorMessage}
          retryLabel="Try again"
          onRetry={onRetry}
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
          <div
            className={
              panelOpen ? "lg:col-span-7 space-y-4 min-w-0" : "lg:col-span-12 space-y-4 min-w-0"
            }
          >
            <DataTable
              caption={`${stageHeading} ${activeTab} queue`}
              columns={columns}
              rows={rows}
              rowKey="id"
              loading={loading}
              compact={panelOpen}
              minWidthClass={panelOpen ? "min-w-0" : "min-w-[640px]"}
              sort={controlledSort}
              onSortChange={onControlledSortChange}
              selectedRowKey={effectiveSelectedRowKey}
              onRowSelect={handleOpenRow}
              emptyIcon={ListChecks}
              emptyTitle={
                activeTab === "waiting"
                  ? "No students are waiting at this stage."
                  : "No students have completed this stage yet."
              }
              emptyDescription={
                searchQuery || departmentFilter !== "all"
                  ? "Try clearing your Tracking ID search or department filter."
                  : activeTab === "waiting"
                    ? "Students appear here as soon as their previous stage is confirmed."
                    : "Confirmed completions for this stage appear here with audit timestamps."
              }
            />

            {/* Accessible Pagination Bar (10 rows per page) */}
            {!loading && totalRows > 0 && (
              <nav
                aria-label="Queue pagination"
                className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-border bg-surface px-4 py-3 shadow-card"
              >
                <p className="font-mono text-xs tabular-nums text-muted">
                  Showing <strong className="text-ink">{startItem}</strong>–
                  <strong className="text-ink">{endItem}</strong> of{" "}
                  <strong className="text-ink">{totalRows}</strong>
                </p>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={page <= 1}
                    onClick={() => onPageChange(page - 1)}
                  >
                    <ChevronLeft size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span>Previous</span>
                  </Button>
                  <span className="px-2 font-mono text-xs tabular-nums text-ink">
                    Page {page} of {totalPages}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={page >= totalPages}
                    onClick={() => onPageChange(page + 1)}
                  >
                    <span>Next</span>
                    <ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />
                  </Button>
                </div>
              </nav>
            )}
          </div>

          <StudentDetailPanel
            panelOpen={panelOpen}
            student={selectedStudent}
            journey={selectedStudentJourney}
            history={selectedStudentHistory}
            documents={selectedDocuments}
            activeStage={activeStage}
            activeTab={activeTab}
            categories={categories}
            feeCategories={feeCategories}
            canChangeCategory={canChangeCategory}
            canEditFeeCategory={canEditFeeCategory}
            loading={detailLoading}
            error={detailError}
            submitting={submitting}
            onRetry={onRetryDetail}
            onClose={handleClosePanel}
            onCategorySave={onCategorySave}
            onFeeCategorySave={onFeeCategorySave}
            onFinalDocumentSubmit={onFinalDocumentSubmit}
            onRequestComplete={() => {
              onClearDialogError?.();
              setConfirmOpen(true);
            }}
            onRequestCorrect={() => {
              onClearDialogError?.();
              setCorrectOpen(true);
            }}
          />
        </div>
      )}

      <ConfirmCompleteDialog
        open={confirmOpen}
        student={selectedStudent}
        stage={activeStage}
        submitting={submitting}
        errorMessage={dialogError}
        onCancel={() => {
          onClearDialogError?.();
          setConfirmOpen(false);
        }}
        onConfirm={async (id, referenceNumber) => {
          const result = await onConfirmComplete(id, referenceNumber);
          if (result?.keepOpen) return;
          setConfirmOpen(false);
        }}
      />

      <CorrectStatusDialog
        open={correctOpen}
        student={selectedStudent}
        stage={activeStage}
        lockedLaterStages={lockPreviewStages}
        submitting={submitting}
        errorMessage={dialogError}
        onCancel={() => {
          onClearDialogError?.();
          setCorrectOpen(false);
        }}
        onConfirm={async (id, reason) => {
          const result = await onConfirmCorrect(id, reason);
          if (result?.keepOpen) return;
          setCorrectOpen(false);
        }}
      />
    </div>
  );
}
