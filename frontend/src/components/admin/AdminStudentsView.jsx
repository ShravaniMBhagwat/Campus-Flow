import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Mail,
  Phone,
  Unlock,
  Users,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ADMISSION_STAGES } from "../../data/stages.js";
import { Button } from "../ui/Button.jsx";
import { DataTable } from "../ui/DataTable.jsx";
import { ErrorState } from "../ui/ErrorState.jsx";
import { FeeBreakdownCard } from "../ui/FeeBreakdownCard.jsx";
import { FilterBar } from "../ui/FilterBar.jsx";
import { ModalDialog } from "../ui/ModalDialog.jsx";
import { MonoTag } from "../ui/MonoTag.jsx";
import { PageHeader } from "../ui/PageHeader.jsx";
import { RouteLine } from "../ui/RouteLine.jsx";
import { Skeleton } from "../ui/Skeleton.jsx";
import { StatusBadge } from "../ui/StatusBadge.jsx";
import { TrackingId } from "../ui/TrackingId.jsx";
import { formatDepartmentLabel, formatGenderLabel } from "../../lib/staffFormatters.js";

function studentStatusBadge(status) {
  if (status === "completed") {
    return <StatusBadge variant="done" label="Completed" />;
  }
  if (status === "inProgress") {
    return <StatusBadge variant="current" label="In progress" />;
  }
  return <StatusBadge variant="locked" label="Not started" />;
}

function historyVariant(action) {
  if (action === "STAGE_RESET") return "danger";
  if (action === "CATEGORY_CHANGED" || action === "FEE_CATEGORY_CHANGED") return "info";
  return "live";
}

function historySummary(entry) {
  if (entry.action === "STAGE_COMPLETED") {
    return `Completed Step ${entry.stageOrder}`;
  }
  if (entry.action === "STAGE_RESET") {
    return entry.newValue === "LOCKED"
      ? `Locked Step ${entry.stageOrder}`
      : `Reopened Step ${entry.stageOrder}`;
  }
  if (entry.action === "CATEGORY_CHANGED") {
    return `Category: ${entry.previousValue || "None"} → ${entry.newValue}`;
  }
  if (entry.action === "FEE_CATEGORY_CHANGED") {
    return `Fee Category: ${entry.previousValue || "Unselected"} → ${entry.newValue}`;
  }
  return entry.action;
}

function ReadOnlyJourneyPanel({
  open,
  detail,
  loading,
  error,
  onRetry,
  onClose,
}) {
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < 1024 : false,
  );
  const mobileBackRef = useRef(null);
  const panelRef = useRef(null);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const mq = window.matchMedia("(max-width: 1023px)");
    const update = () => setIsMobileViewport(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    if (isMobileViewport) {
      mobileBackRef.current?.focus();
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === "Tab" && isMobileViewport && panelRef.current) {
        const focusables = panelRef.current.querySelectorAll(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, isMobileViewport, onClose]);

  if (!open) return null;

  const content = (
    <div
      ref={panelRef}
      className={
        isMobileViewport
          ? "flex h-full min-h-0 flex-col bg-surface text-ink"
          : "flex min-h-0 max-h-[calc(100vh-6.5rem)] flex-col bg-surface text-ink"
      }
    >
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-5 py-4">
        <div className="min-w-0 flex-1 space-y-1">
          {isMobileViewport && (
            <button
              ref={mobileBackRef}
              type="button"
              onClick={onClose}
              className="mb-2 inline-flex min-h-[44px] items-center gap-1.5 rounded-control border border-border-strong bg-surface px-3 text-sm font-medium text-ink hover:bg-surface-subtle transition-colors duration-150 cursor-pointer"
            >
              <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Back to students</span>
            </button>
          )}
          {loading && !detail ? (
            <div className="space-y-2 py-1">
              <Skeleton className="h-5 w-44" />
              <Skeleton className="h-4 w-32" />
            </div>
          ) : detail ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold text-ink leading-snug break-words">
                  {detail.name}
                </h2>
                <StatusBadge
                  variant={detail.status === "COMPLETED" ? "done" : "current"}
                  label={detail.status === "COMPLETED" ? "Completed" : "In progress"}
                />
              </div>
              <p className="text-sm text-muted">
                {detail.course}, {formatDepartmentLabel(detail.departmentName)}
              </p>
            </>
          ) : (
            <h2 className="text-lg font-semibold text-ink">Journey detail</h2>
          )}
        </div>

        {!isMobileViewport && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close journey detail"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-control border border-border bg-surface text-muted hover:bg-surface-subtle hover:text-ink transition-colors duration-150 cursor-pointer"
          >
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-5 space-y-5">
        {loading && !detail ? (
          <div className="space-y-4">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
        ) : error && !detail ? (
          <ErrorState
            title="Could not load student journey"
            message={error}
            retryLabel="Try again"
            onRetry={onRetry}
          />
        ) : (
          detail && (
            <>
              <section aria-label="Student record summary" className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <TrackingId value={detail.trackingId} />
                  <span className="font-mono text-xs tabular-nums text-muted">
                    CAP: <strong className="text-ink">{detail.capNumber}</strong>
                  </span>
                </div>

                <dl className="grid grid-cols-1 gap-2.5 rounded-control border border-border bg-surface-subtle p-3.5 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">
                      Category
                    </dt>
                    <dd className="mt-0.5 font-medium text-ink">
                      {detail.categoryName || "Not assigned"}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">
                      Admission Category
                    </dt>
                    <dd className="mt-0.5 font-mono text-ink">
                      {detail.admissionCategory || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">
                      Gender
                    </dt>
                    <dd className="mt-0.5 font-medium text-ink">
                      {formatGenderLabel(detail.gender)}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">
                      Merit No
                    </dt>
                    <dd className="mt-0.5 font-mono tabular-nums text-ink">
                      {detail.meritNo !== null && detail.meritNo !== undefined
                        ? detail.meritNo
                        : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">
                      Merit %
                    </dt>
                    <dd className="mt-0.5 font-mono tabular-nums text-ink">
                      {detail.meritPercent !== null &&
                      detail.meritPercent !== undefined
                        ? `${detail.meritPercent}%`
                        : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">
                      Admission Round
                    </dt>
                    <dd className="mt-0.5 font-medium text-ink">
                      {detail.admissionRound || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">
                      Fee Category
                    </dt>
                    <dd className="mt-0.5 font-medium text-ink">
                      {detail.feeSummary?.selected ? detail.feeSummary.name : "To be confirmed"}
                    </dd>
                  </div>
                  {(detail.technical || detail.deptCode) && (
                    <div>
                      <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">
                        Technical / Dept Code
                      </dt>
                      <dd className="mt-0.5 font-mono text-ink">
                        {[
                          detail.technical ? `Tech: ${detail.technical}` : null,
                          detail.deptCode ? `Dept: ${detail.deptCode}` : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">
                      Mobile (masked)
                    </dt>
                    <dd className="mt-0.5 flex items-center gap-1.5 font-mono text-ink">
                      <Phone size={12} strokeWidth={1.75} aria-hidden="true" />
                      <span>{detail.maskedMobile}</span>
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">
                      Email
                    </dt>
                    <dd className="mt-0.5 flex items-center gap-1.5 font-mono text-ink break-all">
                      <Mail size={12} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
                      <span>{detail.email}</span>
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">
                      Journey started (IST)
                    </dt>
                    <dd className="mt-0.5 font-mono text-ink">
                      {detail.createdAtLabel}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">
                      Completed (IST)
                    </dt>
                    <dd className="mt-0.5 font-mono text-ink">
                      {detail.completedAtLabel || "In progress"}
                    </dd>
                  </div>
                </dl>
              </section>

              <section aria-label="Fee breakdown" className="space-y-2.5">
                <FeeBreakdownCard feeSummary={detail.feeSummary} compact />
              </section>

              <section aria-label="Ten-stage timeline" className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted">
                    Stage timeline (read-only)
                  </h3>
                  <MonoTag variant="neutral">READ-ONLY</MonoTag>
                </div>
                <div className="rounded-control border border-border bg-surface p-3.5">
                  <RouteLine
                    stops={detail.stages}
                    orientation="vertical"
                    theme="light"
                    showStatusIcons
                    ariaLabel="Student 10-stage progress"
                  />
                </div>
              </section>

              <section aria-label="Journey audit history" className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted">
                    Audit history
                  </h3>
                  <span className="font-mono text-[11px] tabular-nums text-muted">
                    {detail.history.length}{" "}
                    {detail.history.length === 1 ? "entry" : "entries"}
                  </span>
                </div>

                {detail.history.length === 0 ? (
                  <p className="rounded-control border border-border bg-surface-subtle px-3.5 py-3 text-xs text-muted">
                    No stage completions or edits recorded yet.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {detail.history.map((entry) => (
                      <li
                        key={entry.id}
                        className="rounded-control border border-border bg-surface px-3.5 py-2.5 text-xs space-y-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <MonoTag variant={historyVariant(entry.action)}>
                            {entry.previousValue && entry.newValue
                              ? `${entry.previousValue} → ${entry.newValue}`
                              : entry.action}
                          </MonoTag>
                          <span className="font-mono text-[11px] tabular-nums text-muted">
                            {entry.timestampLabel}
                          </span>
                        </div>
                        <p className="font-medium text-ink">
                          {historySummary(entry)}
                        </p>
                        <p className="text-muted">By {entry.staffName}</p>
                        {entry.referenceNumber && (
                          <p className="font-mono text-ink">
                            Receipt / Ref: {entry.referenceNumber}
                          </p>
                        )}
                        {entry.reason && (
                          <p className="rounded-tag border border-border bg-surface-subtle px-2.5 py-1.5 text-ink">
                            Reason: {entry.reason}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          )
        )}
      </div>
    </div>
  );

  const label = detail?.name
    ? `Read-only journey for ${detail.name}`
    : "Read-only student journey detail";

  if (isMobileViewport) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="fixed inset-0 z-40 flex flex-col overflow-hidden bg-surface lg:hidden"
      >
        {content}
      </div>
    );
  }

  return (
    <aside aria-label={label} className="hidden lg:block lg:col-span-5">
      <div className="sticky top-20 max-h-[calc(100vh-6.5rem)] overflow-hidden rounded-panel border border-border bg-surface shadow-card flex flex-col">
        {content}
      </div>
    </aside>
  );
}

export function AdminStudentsView({
  departments = [],
  categories = [],
  searchInput,
  onSearchChange,
  departmentId,
  onDepartmentChange,
  categoryId,
  onCategoryChange,
  status,
  onStatusChange,
  stageOrder,
  onStageOrderChange,
  sort,
  onSortChange,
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
  selectedTrackingId = null,
  detail = null,
  detailLoading = false,
  detailError = "",
  onOpenJourney,
  onCloseJourney,
  onRetryDetail,
  unlocking = false,
  onUnlockStudent = null,
  exporting = false,
  onExportCsv = null,
}) {
  const [unlockTarget, setUnlockTarget] = useState(null);
  const [unlockError, setUnlockError] = useState("");
  const lastTriggerRef = useRef(null);
  const panelOpen = Boolean(selectedTrackingId || detailLoading || detailError);

  const hasActiveFilters = Boolean(
    searchInput.trim() ||
      departmentId ||
      categoryId ||
      status ||
      stageOrder ||
      sort !== "trackingId",
  );

  function handleOpenRow(row, event) {
    if (!row.trackingId) return;
    if (event?.currentTarget) {
      lastTriggerRef.current = event.currentTarget;
    }
    onOpenJourney(row.trackingId);
  }

  function handleClosePanel() {
    onCloseJourney();
    const opener = lastTriggerRef.current;
    if (opener && typeof opener.focus === "function") {
      requestAnimationFrame(() => opener.focus());
    }
  }

  const controlledSort =
    sort === "trackingId"
      ? { key: "trackingId", dir: "asc" }
      : sort === "name"
        ? { key: "name", dir: "asc" }
        : sort === "oldest"
          ? { key: "lastActivityLabel", dir: "asc" }
          : sort === "newest"
            ? { key: "lastActivityLabel", dir: "desc" }
            : null;

  function handleTableSort(nextSort) {
    if (nextSort.key === "trackingId") {
      onSortChange("trackingId");
    } else if (nextSort.key === "name") {
      onSortChange("name");
    } else if (nextSort.key === "lastActivityLabel") {
      onSortChange(nextSort.dir === "desc" ? "newest" : "oldest");
    }
  }

  const columns = [
    {
      key: "meritNo",
      label: "MeritNo",
      mono: true,
      render: (row) => (
        <span className="whitespace-nowrap">{row.meritNo ?? "—"}</span>
      ),
    },
    {
      key: "meritPercent",
      label: "Merit %",
      mono: true,
      render: (row) => (
        <span className="whitespace-nowrap">
          {row.meritPercent !== null && row.meritPercent !== undefined
            ? Number(row.meritPercent).toFixed(2)
            : "—"}
        </span>
      ),
    },
    {
      key: "capNumber",
      label: "Application ID",
      mono: true,
      render: (row) => (
        <span className="whitespace-nowrap">{row.capNumber || "—"}</span>
      ),
    },
    {
      key: "name",
      label: "Name of the Candidate",
      sortable: true,
      render: (row) => (
        <div className="min-w-0">
          <p className="font-medium text-ink whitespace-nowrap">{row.name}</p>
        </div>
      ),
    },
    {
      key: "gender",
      label: "Gender",
      mono: true,
      render: (row) => (
        <span className="whitespace-nowrap">{row.gender || "—"}</span>
      ),
    },
    {
      key: "technical",
      label: "Technical",
      mono: true,
      render: (row) => (
        <span className="whitespace-nowrap">{row.technical || "—"}</span>
      ),
    },
    {
      key: "categoryName",
      label: "Category",
      render: (row) => (
        <span className="whitespace-nowrap text-sm text-ink">
          {row.categoryName || "—"}
        </span>
      ),
    },
    {
      key: "admissionCategory",
      label: "SeatType",
      mono: true,
      render: (row) => (
        <span className="whitespace-nowrap text-xs text-ink">
          {row.admissionCategory || "—"}
        </span>
      ),
    },
    {
      key: "deptCode",
      label: "Dept Code",
      mono: true,
      render: (row) => (
        <span className="whitespace-nowrap">{row.deptCode || "—"}</span>
      ),
    },
    {
      key: "departmentName",
      label: "Department",
      render: (row) => (
        <span
          title={formatDepartmentLabel(row.departmentName, row.departmentCode)}
          className="whitespace-nowrap text-sm text-ink"
        >
          {formatDepartmentLabel(row.departmentName, row.departmentCode)}
        </span>
      ),
    },
    {
      key: "admissionRound",
      label: "Admission Round",
      render: (row) => (
        <span className="whitespace-nowrap text-xs text-ink">
          {row.admissionRound || "—"}
        </span>
      ),
    },
    {
      key: "feeCategoryName",
      label: "Fee Category",
      render: (row) => (
        <span className="whitespace-nowrap text-xs text-ink">
          {row.feeCategoryName || "To be confirmed"}
        </span>
      ),
    },
    {
      key: "trackingId",
      label: "Tracking ID",
      sortable: true,
      mono: true,
      render: (row) => (
        <span className="whitespace-nowrap">{row.trackingId || "—"}</span>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          {studentStatusBadge(row.status)}
          {row.isLocked && <StatusBadge variant="error" label="Locked" />}
        </div>
      ),
    },
    {
      key: "currentStageOrder",
      label: "Stage",
      mono: true,
      render: (row) =>
        row.currentStageOrder ? (
          <span className="whitespace-nowrap">Step {row.currentStageOrder}</span>
        ) : (
          "—"
        ),
    },
    {
      key: "lastActivityLabel",
      label: "Last activity (IST)",
      sortable: true,
      mono: true,
      render: (row) => (
        <span className="whitespace-nowrap">{row.lastActivityLabel}</span>
      ),
    },
    {
      key: "action",
      label: "Action",
      align: "right",
      render: (row) => (
        <div className="flex items-center justify-end gap-2">
          {row.isLocked && onUnlockStudent && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={(e) => {
                e.stopPropagation();
                setUnlockError("");
                setUnlockTarget(row);
              }}
            >
              <Unlock size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Unlock</span>
            </Button>
          )}
          {row.trackingId ? (
            <Button
              type="button"
              size="sm"
              variant={selectedTrackingId === row.trackingId ? "primary" : "secondary"}
              onClick={(e) => handleOpenRow(row, e)}
            >
              <Eye size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>View</span>
            </Button>
          ) : !row.isLocked ? (
            <span className="font-mono text-xs text-muted whitespace-nowrap">
              No journey
            </span>
          ) : null}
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
          title="Students"
          description="Imported CAP admission roster and live individual journeys."
        />
        <ErrorState
          title="Administrator access required"
          message={error}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Students"
        description="Search imported admission records and inspect read-only student journeys."
        badge={
          <div className="flex flex-wrap items-center gap-2">
            <MonoTag variant="live">READ-ONLY ROSTER</MonoTag>
            {reconnecting && (
              <MonoTag variant="warn" aria-live="polite">
                Reconnecting...
              </MonoTag>
            )}
          </div>
        }
        actions={
          onExportCsv && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={exporting}
              disabled={loading || exporting}
              onClick={onExportCsv}
            >
              <Download size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>Export CSV</span>
            </Button>
          )
        }
      />

      <FilterBar
        searchValue={searchInput}
        onSearchChange={onSearchChange}
        searchLabel="Search students by name, CAP number, or Tracking ID"
        searchPlaceholder="Search name, CAP number, or Tracking ID..."
        selects={[
          {
            id: "admin-students-department",
            label: "Filter by department",
            value: departmentId,
            onChange: onDepartmentChange,
            options: [
              { value: "", label: "All departments" },
              ...departments.map((d) => ({
                value: String(d.id),
                label: formatDepartmentLabel(d.name, d.code),
              })),
            ],
          },
          {
            id: "admin-students-category",
            label: "Filter by category",
            value: categoryId,
            onChange: onCategoryChange,
            options: [
              { value: "", label: "All categories" },
              ...categories.map((c) => ({ value: String(c.id), label: c.name })),
            ],
          },
          {
            id: "admin-students-status",
            label: "Filter by status",
            value: status,
            onChange: onStatusChange,
            options: [
              { value: "", label: "All statuses" },
              { value: "notStarted", label: "Not started" },
              { value: "inProgress", label: "In progress" },
              { value: "completed", label: "Completed" },
            ],
          },
          {
            id: "admin-students-stage",
            label: "Filter by stage",
            value: stageOrder,
            onChange: onStageOrderChange,
            options: [
              { value: "", label: "All stages" },
              ...ADMISSION_STAGES.map((s) => ({
                value: String(s.id),
                label: `Step ${s.id}: ${s.name}`,
              })),
            ],
          },
          {
            id: "admin-students-sort",
            label: "Sort students",
            value: sort,
            onChange: onSortChange,
            options: [
              { value: "trackingId", label: "Sort: Tracking ID" },
              { value: "name", label: "Sort: Student name" },
              { value: "oldest", label: "Sort: Oldest journey" },
              { value: "newest", label: "Sort: Newest journey" },
            ],
          },
        ]}
        actions={
          hasActiveFilters && (
            <Button type="button" variant="ghost" size="sm" onClick={onClearFilters}>
              Clear filters
            </Button>
          )
        }
      />

      {error ? (
        <ErrorState
          title="Could not load student roster"
          message={error}
          retryLabel="Try again"
          onRetry={onRetry}
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
          <div
            className={
              panelOpen
                ? "lg:col-span-7 space-y-4 min-w-0"
                : "lg:col-span-12 space-y-4 min-w-0"
            }
          >
            <DataTable
              caption="Admitted students and journey statuses"
              columns={columns}
              rows={rows}
              rowKey="rowKey"
              loading={loading}
              compact={panelOpen}
              minWidthClass="min-w-[1280px]"
              sort={controlledSort}
              onSortChange={handleTableSort}
              selectedRowKey={selectedTrackingId}
              onRowSelect={(row, e) => {
                if (row.trackingId) handleOpenRow(row, e);
              }}
              emptyIcon={Users}
              emptyTitle="No matching students found"
              emptyDescription={
                hasActiveFilters
                  ? "Try adjusting or clearing your search and filter selections."
                  : "Students appear here once imported into the admission roster."
              }
            />

            {!loading && totalRows > 0 && (
              <nav
                aria-label="Students pagination"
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

          <ReadOnlyJourneyPanel
            open={panelOpen}
            detail={detail}
            loading={detailLoading}
            error={detailError}
            onRetry={onRetryDetail}
            onClose={handleClosePanel}
          />
        </div>
      )}

      <ModalDialog
        open={Boolean(unlockTarget)}
        onClose={() => {
          if (!unlocking) {
            setUnlockTarget(null);
            setUnlockError("");
          }
        }}
        disableClose={unlocking}
        title="Unlock student entry"
        subtitle="Clears the 15-minute lockout after failed verification attempts."
      >
        <div className="space-y-4">
          {unlockError && (
            <p role="alert" className="text-sm font-medium text-danger">
              {unlockError}
            </p>
          )}
          <p className="text-sm text-ink">
            Allow <strong>{unlockTarget?.name}</strong> to attempt CAP verification again
            immediately?
          </p>
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              disabled={unlocking}
              onClick={() => setUnlockTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              loading={unlocking}
              onClick={async () => {
                if (!unlockTarget || !onUnlockStudent) return;
                const res = await onUnlockStudent(unlockTarget);
                if (!res?.ok) {
                  setUnlockError(res?.message || "Could not unlock student entry.");
                  return;
                }
                setUnlockTarget(null);
              }}
            >
              Confirm Unlock
            </Button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
