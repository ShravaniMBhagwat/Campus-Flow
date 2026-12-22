import {
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  RotateCcw,
  Tag,
} from "lucide-react";
import { ADMISSION_STAGES } from "../../data/stages.js";
import { Button } from "../ui/Button.jsx";
import { DataTable } from "../ui/DataTable.jsx";
import { ErrorState } from "../ui/ErrorState.jsx";
import { MonoTag } from "../ui/MonoTag.jsx";
import { PageHeader } from "../ui/PageHeader.jsx";

function actionBadge(action) {
  if (action === "STAGE_RESET") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-tag border border-danger/25 bg-danger-bg px-2.5 py-0.5 text-xs font-medium text-danger whitespace-nowrap">
        <RotateCcw size={13} strokeWidth={1.75} aria-hidden="true" />
        <span>Stage reset</span>
      </span>
    );
  }
  if (action === "CATEGORY_CHANGED") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-tag border border-info/25 bg-info-bg px-2.5 py-0.5 text-xs font-medium text-info whitespace-nowrap">
        <Tag size={13} strokeWidth={1.75} aria-hidden="true" />
        <span>Category changed</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-tag border border-done/25 bg-done-bg px-2.5 py-0.5 text-xs font-medium text-done whitespace-nowrap">
      <CheckCircle2 size={13} strokeWidth={1.75} aria-hidden="true" />
      <span>Stage completed</span>
    </span>
  );
}

export function AdminActivityView({
  staffOptions = [],
  action,
  onActionChange,
  staffId,
  onStaffIdChange,
  stageOrder,
  onStageOrderChange,
  from,
  onFromChange,
  to,
  onToChange,
  dateRangeError = "",
  correctionsOnly,
  onCorrectionsOnlyChange,
  onClearFilters,
  page,
  pageSize,
  totalRows,
  totalPages,
  onPageChange,
  rows = [],
  loading = false,
  error = "",
  forbidden = false,
  reconnecting = false,
  onRetry,
}) {
  const hasActiveFilters = Boolean(
    action || staffId || stageOrder || from || to || correctionsOnly,
  );

  const columns = [
    {
      key: "timeLabel",
      label: "Time (IST)",
      mono: true,
      render: (row) => (
        <span className="whitespace-nowrap">{row.timeLabel}</span>
      ),
    },
    {
      key: "trackingId",
      label: "Tracking ID",
      mono: true,
      render: (row) => (
        <span className="whitespace-nowrap">{row.trackingId}</span>
      ),
    },
    {
      key: "action",
      label: "Action",
      render: (row) => actionBadge(row.action),
    },
    {
      key: "stageOrder",
      label: "Stage",
      mono: true,
      render: (row) =>
        row.stageOrder ? (
          <span className="whitespace-nowrap">Step {row.stageOrder}</span>
        ) : (
          "—"
        ),
    },
    {
      key: "staffName",
      label: "Staff",
      render: (row) => (
        <span className="whitespace-nowrap font-medium text-ink">
          {row.staffName}
        </span>
      ),
    },
    {
      key: "details",
      label: "Details & Reason",
      render: (row) => (
        <div className="min-w-[220px] space-y-1 text-xs">
          <p className="font-mono text-ink">
            {row.previousValue || "None"} → {row.newValue}
          </p>
          {row.referenceNumber && (
            <p className="font-mono text-muted">
              Receipt / Ref: <span className="text-ink">{row.referenceNumber}</span>
            </p>
          )}
          {row.reason && (
            <p className="rounded-tag border border-border bg-surface-subtle px-2.5 py-1 text-ink">
              <span className="font-semibold">Reason:</span> {row.reason}
            </p>
          )}
        </div>
      ),
    },
  ];

  const startItem = totalRows === 0 ? 0 : (page - 1) * pageSize + 1;
  const endItem = Math.min(totalRows, page * pageSize);

  if (forbidden) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Activity"
          description="Append-only audit trail of stage completions, resets, and category changes."
        />
        <ErrorState title="Administrator access required" message={error} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Activity"
        description="Append-only audit trail of stage completions, resets, and category edits (IST)."
        badge={
          <div className="flex flex-wrap items-center gap-2">
            <MonoTag variant="neutral">APPEND-ONLY LOG</MonoTag>
            {reconnecting && (
              <MonoTag variant="warn" aria-live="polite">
                Reconnecting...
              </MonoTag>
            )}
          </div>
        }
      />

      {/* Filter Bar */}
      <section
        aria-label="Filter activity log"
        className="rounded-panel border border-border bg-surface p-4 shadow-card space-y-3"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1 min-w-0">
            <label
              htmlFor="activity-filter-action"
              className="block text-xs font-medium text-ink"
            >
              Action
            </label>
            <div className="relative">
              <select
                id="activity-filter-action"
                value={correctionsOnly ? "STAGE_RESET" : action}
                disabled={correctionsOnly}
                onChange={(e) => onActionChange(e.target.value)}
                className="block h-[44px] w-full appearance-none truncate rounded-control border border-border-strong bg-surface pl-3 pr-9 text-sm text-ink focus:border-brand disabled:bg-surface-subtle disabled:opacity-65"
              >
                <option value="">All actions</option>
                <option value="STAGE_COMPLETED">Stage completed</option>
                <option value="STAGE_RESET">Stage reset</option>
                <option value="CATEGORY_CHANGED">Category changed</option>
              </select>
              <ChevronDown
                size={15}
                strokeWidth={1.75}
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
              />
            </div>
          </div>

          <div className="space-y-1 min-w-0">
            <label
              htmlFor="activity-filter-staff"
              className="block text-xs font-medium text-ink"
            >
              Staff member
            </label>
            <div className="relative">
              <select
                id="activity-filter-staff"
                value={staffId}
                onChange={(e) => onStaffIdChange(e.target.value)}
                className="block h-[44px] w-full appearance-none truncate rounded-control border border-border-strong bg-surface pl-3 pr-9 text-sm text-ink focus:border-brand"
              >
                <option value="">All staff</option>
                {staffOptions.map((st) => (
                  <option key={st.id} value={String(st.id)}>
                    {st.name}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={15}
                strokeWidth={1.75}
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
              />
            </div>
          </div>

          <div className="space-y-1 min-w-0">
            <label
              htmlFor="activity-filter-stage"
              className="block text-xs font-medium text-ink"
            >
              Stage
            </label>
            <div className="relative">
              <select
                id="activity-filter-stage"
                value={stageOrder}
                onChange={(e) => onStageOrderChange(e.target.value)}
                className="block h-[44px] w-full appearance-none truncate rounded-control border border-border-strong bg-surface pl-3 pr-9 text-sm text-ink focus:border-brand"
              >
                <option value="">All stages</option>
                {ADMISSION_STAGES.map((st) => (
                  <option key={st.id} value={String(st.id)}>
                    Step {st.id}: {st.name}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={15}
                strokeWidth={1.75}
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
              />
            </div>
          </div>

          <div className="space-y-1 min-w-0">
            <label
              htmlFor="activity-filter-from"
              className="block text-xs font-medium text-ink"
            >
              From date (IST)
            </label>
            <input
              id="activity-filter-from"
              type="date"
              value={from}
              onChange={(e) => onFromChange(e.target.value)}
              className="block h-[44px] w-full rounded-control border border-border-strong bg-surface px-3 text-sm text-ink focus:border-brand"
            />
          </div>

          <div className="space-y-1 min-w-0">
            <label
              htmlFor="activity-filter-to"
              className="block text-xs font-medium text-ink"
            >
              To date (IST)
            </label>
            <input
              id="activity-filter-to"
              type="date"
              value={to}
              onChange={(e) => onToChange(e.target.value)}
              className="block h-[44px] w-full rounded-control border border-border-strong bg-surface px-3 text-sm text-ink focus:border-brand"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
            <input
              type="checkbox"
              checked={correctionsOnly}
              onChange={(e) => onCorrectionsOnlyChange(e.target.checked)}
              className="h-5 w-5 rounded border-border-strong accent-brand cursor-pointer"
            />
            <span>Corrections only</span>
          </label>

          {hasActiveFilters && (
            <Button type="button" variant="ghost" size="sm" onClick={onClearFilters}>
              Clear filters
            </Button>
          )}
        </div>

        {dateRangeError && (
          <p role="alert" className="text-xs font-medium text-danger">
            {dateRangeError}
          </p>
        )}
      </section>

      {error ? (
        <ErrorState
          title="Could not load activity log"
          message={error}
          retryLabel="Try again"
          onRetry={onRetry}
        />
      ) : (
        <>
          <DataTable
            caption="Campus admission audit activity log"
            columns={columns}
            rows={rows}
            rowKey="id"
            loading={loading}
            minWidthClass="min-w-[820px]"
            emptyIcon={ClipboardList}
            emptyTitle="No activity entries match your filters"
            emptyDescription={
              hasActiveFilters
                ? "Try clearing or broadening the date range, staff, or action filters."
                : "Audit entries appear here as staff confirm stages, reset statuses, or update categories."
            }
          />

          {!loading && totalRows > 0 && (
            <nav
              aria-label="Activity log pagination"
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
        </>
      )}
    </div>
  );
}
