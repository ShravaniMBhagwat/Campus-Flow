import { ChevronDown, ChevronUp, ListChecks, RotateCcw } from "lucide-react";
import { useState } from "react";
import { StaffLayout } from "../../components/layout/StaffLayout.jsx";
import { StaffQueueView } from "../../components/staff/StaffQueueView.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { MonoTag } from "../../components/ui/MonoTag.jsx";
import { SegmentedControl } from "../../components/ui/SegmentedControl.jsx";
import { useToast } from "../../components/ui/Toast.jsx";
import { useDemoStaffQueue } from "../../demo/useDemoStaffQueue.js";
import { useDocumentTitle } from "../../hooks/useDocumentTitle.js";

const PREVIEW_STAFF_SECTIONS = [
  {
    label: "WORK",
    items: [
      {
        label: "Queue",
        to: "/preview/staff",
        end: true,
        icon: ListChecks,
      },
    ],
  },
];

const VIEW_MODE_OPTIONS = [
  { value: "live", label: "Live" },
  { value: "empty", label: "Empty" },
  { value: "loading", label: "Skeleton" },
  { value: "error", label: "Error" },
];

export default function StaffQueuePreviewPage() {
  useDocumentTitle("Staff Queue Preview");
  const { showToast } = useToast();
  const [controlsOpen, setControlsOpen] = useState(false);
  const queue = useDemoStaffQueue({ initialStage: 3 });

  const lockPreviewStages = queue.selectedStudent
    ? queue.getLockPreviewForStudent(queue.selectedStudent)
    : [];

  function handleConfirmComplete(studentId) {
    const result = queue.confirmStudentStage(studentId);
    if (!result) return;
    queue.closeStudentPanel();
    showToast({
      variant: "success",
      title: `Step ${queue.selectedStageId} marked complete`,
      message: `${result.student.name} (${result.student.trackingId}) moved to Completed.`,
    });
  }

  function handleConfirmCorrect(studentId, reason) {
    const result = queue.correctStudentStage(studentId, reason);
    if (!result) return;
    const lockedNote =
      result.lockedLaterStages.length > 0
        ? ` Locked stages: ${result.lockedLaterStages.join(", ")}.`
        : "";
    showToast({
      variant: "info",
      title: `Step ${queue.selectedStageId} returned to Waiting`,
      message: `${result.student.name} (${result.student.trackingId}).${lockedNote}`,
    });
  }

  function handleCategorySave(studentId, nextCategory) {
    const result = queue.changeStudentCategory(studentId, nextCategory);
    if (!result) return;
    showToast({
      variant: "info",
      title: result.changed ? "Category updated" : "Category confirmed",
      message: `${result.student.name}: ${result.student.category}.`,
    });
  }

  const previewControls = (
    <section
      aria-label="Preview controls"
      className="rounded-panel border border-dashed border-border-strong bg-surface p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted">
          PREVIEW CONTROLS, not part of the final app
        </p>
        <button
          type="button"
          aria-expanded={controlsOpen}
          onClick={() => setControlsOpen((open) => !open)}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-control border border-border bg-surface-subtle px-3 text-xs font-medium text-ink hover:bg-locked-bg transition-colors duration-150 cursor-pointer"
        >
          <span>{controlsOpen ? "Hide controls" : "Show controls"}</span>
          {controlsOpen ? (
            <ChevronUp size={15} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <ChevronDown size={15} strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>
      </div>

      {controlsOpen && (
        <div className="flex flex-col gap-3 border-t border-border pt-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <label
                htmlFor="preview-staff-stage"
                className="block text-xs font-medium text-ink"
              >
                Staff member&apos;s stage (1–10)
              </label>
              <select
                id="preview-staff-stage"
                value={queue.selectedStageId}
                onChange={(e) => queue.setSelectedStageId(Number(e.target.value))}
                className="min-h-[44px] rounded-control border border-border-strong bg-surface px-3 text-sm text-ink focus:border-brand"
              >
                {queue.stages.map((st) => (
                  <option key={st.id} value={st.id}>
                    Step {st.id}: {st.fullName || st.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <p className="text-xs font-medium text-ink">View state</p>
              <SegmentedControl
                label="Preview view state"
                options={VIEW_MODE_OPTIONS}
                value={queue.viewMode}
                onChange={queue.setViewMode}
              />
            </div>
          </div>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              queue.resetDemo();
              showToast({
                variant: "info",
                title: "Demo reset",
                message: "Restored initial 1,200 seeded student records.",
              });
            }}
          >
            <RotateCcw size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>Reset demo</span>
          </Button>
        </div>
      )}
    </section>
  );

  return (
    <StaffLayout
      sectionsOverride={PREVIEW_STAFF_SECTIONS}
      previewUser={{
        name: queue.assignedStaff.name,
        role: "STAFF",
      }}
      topBanner={
        <div className="border-b border-info/20 bg-info-bg px-4 py-2 text-center text-xs text-ink">
          <span className="inline-flex flex-wrap items-center justify-center gap-2">
            <MonoTag variant="info">DEMO DATA</MonoTag>
            <span>Not connected to the server.</span>
          </span>
        </div>
      }
    >
      <StaffQueueView
        activeStage={queue.activeStage}
        assignedStaff={queue.assignedStaff}
        departments={queue.departments}
        categories={queue.categories}
        activeTab={queue.activeTab}
        waitingCount={queue.waitingCount}
        completedCount={queue.completedCount}
        searchQuery={queue.searchQuery}
        departmentFilter={queue.departmentFilter}
        sortOrder={queue.sortOrder}
        page={queue.page}
        pageSize={queue.pageSize}
        totalRows={queue.totalRows}
        totalPages={queue.totalPages}
        rows={queue.rows}
        selectedStudent={queue.selectedStudent}
        selectedStudentJourney={queue.selectedStudentJourney}
        selectedStudentHistory={queue.selectedStudentHistory}
        canChangeCategory={queue.canChangeCategory}
        loading={queue.loading}
        error={queue.error}
        lockPreviewStages={lockPreviewStages}
        onTabChange={queue.setActiveTab}
        onSearchChange={queue.setSearchQuery}
        onDepartmentChange={queue.setDepartmentFilter}
        onSortOrderChange={queue.setSortOrder}
        onPageChange={queue.setPage}
        onSelectStudent={queue.selectStudent}
        onCloseStudentPanel={queue.closeStudentPanel}
        onRetry={() => queue.setViewMode("live")}
        onCategorySave={handleCategorySave}
        onConfirmComplete={handleConfirmComplete}
        onConfirmCorrect={handleConfirmCorrect}
        previewControls={previewControls}
      />
    </StaffLayout>
  );
}
