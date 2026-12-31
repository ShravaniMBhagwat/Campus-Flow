import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  Mail,
  Phone,
  RotateCcw,
  Tag,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Alert } from "../ui/Alert.jsx";
import { Button } from "../ui/Button.jsx";
import { ErrorState } from "../ui/ErrorState.jsx";
import { FeeBreakdownCard } from "../ui/FeeBreakdownCard.jsx";
import { MonoTag } from "../ui/MonoTag.jsx";
import { RouteLine } from "../ui/RouteLine.jsx";
import { Select } from "../ui/Select.jsx";
import { Skeleton } from "../ui/Skeleton.jsx";
import { StatusBadge } from "../ui/StatusBadge.jsx";
import { TrackingId } from "../ui/TrackingId.jsx";
import { Stage3DocumentSubmission } from "./Stage3DocumentSubmission.jsx";
import { formatDepartmentLabel, formatGenderLabel } from "../../lib/staffFormatters.js";

function formatHistoryAction(entry) {
  if (entry.action === "STAGE_COMPLETED") {
    return `Completed Step ${entry.stageId} (${entry.stageName})`;
  }
  if (entry.action === "STAGE_RESET") {
    return entry.newStatus === "LOCKED"
      ? `Locked Step ${entry.stageId} (${entry.stageName})`
      : `Returned Step ${entry.stageId} to Waiting (${entry.stageName})`;
  }
  if (entry.action === "CATEGORY_CHANGED") {
    return `Category verified at Step ${entry.stageId}`;
  }
  if (entry.action === "FEE_CATEGORY_CHANGED") {
    return `Fee category updated at Step ${entry.stageId}`;
  }
  return entry.stageName;
}

function historyTagVariant(entry) {
  if (entry.action === "STAGE_COMPLETED") return "live";
  if (entry.action === "STAGE_RESET") {
    return entry.newStatus === "LOCKED" ? "neutral" : "danger";
  }
  return "info";
}

function historyTagText(entry) {
  if (entry.action === "STAGE_COMPLETED") return "COMPLETED";
  if (entry.action === "STAGE_RESET") {
    return `${entry.previousStatus} → ${entry.newStatus}`;
  }
  return `${entry.previousStatus || "Unset"} → ${entry.newStatus}`;
}

export function StudentDetailPanel({
  panelOpen = false,
  student,
  journey,
  history = [],
  documents = null,
  activeStage,
  activeTab,
  categories = [],
  feeCategories = [],
  canChangeCategory = false,
  canEditFeeCategory = false,
  loading = false,
  error = "",
  submitting = false,
  onRetry,
  onClose,
  onCategorySave,
  onFeeCategorySave,
  onFinalDocumentSubmit,
  onRequestComplete,
  onRequestCorrect,
}) {
  const normalizedCategories = categories.map((cat) =>
    typeof cat === "string"
      ? { value: cat, label: cat }
      : { value: String(cat.id), label: cat.name },
  );

  const currentCategoryOptionValue = (() => {
    if (!student?.category) return "";
    const match = normalizedCategories.find(
      (c) => c.label === student.category || c.value === String(student.category),
    );
    return match ? match.value : "";
  })();

  const [draftCategoryValue, setDraftCategoryValue] = useState(
    currentCategoryOptionValue,
  );
  const currentFeeCategoryValue = student?.feeCategoryId
    ? String(student.feeCategoryId)
    : "";
  const [draftFeeCategoryValue, setDraftFeeCategoryValue] = useState(
    currentFeeCategoryValue,
  );
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < 1024 : false,
  );
  const mobileCloseRef = useRef(null);
  const panelRef = useRef(null);

  useEffect(() => {
    setDraftCategoryValue(currentCategoryOptionValue);
  }, [student?.id, student?.category, currentCategoryOptionValue]);

  useEffect(() => {
    setDraftFeeCategoryValue(currentFeeCategoryValue);
  }, [student?.id, student?.feeCategoryId, currentFeeCategoryValue]);

  const isOpen = panelOpen || Boolean(student);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const mq = window.matchMedia("(max-width: 1023px)");
    const update = () => setIsMobileViewport(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;

    if (isMobileViewport) {
      mobileCloseRef.current?.focus();
    }

    function handleKeyDown(event) {
      // Do not intercept Escape if another modal dialog is stacked on top
      const modalCount = document.querySelectorAll('[role="dialog"]').length;
      if (event.key === "Escape" && modalCount <= 1) {
        event.preventDefault();
        onClose();
        return;
      }

      if (
        event.key === "Tab" &&
        isMobileViewport &&
        panelRef.current &&
        modalCount <= 1
      ) {
        const focusables = panelRef.current.querySelectorAll(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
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
  }, [isOpen, isMobileViewport, onClose]);

  if (!isOpen) return null;

  const stageOrder = activeStage?.order ?? activeStage?.id;

  const canCompleteCurrentStage =
    Boolean(student && activeStage) &&
    activeTab === "waiting" &&
    student.status === "IN_PROGRESS" &&
    student.currentStage === stageOrder;

  const canCorrectThisStage =
    Boolean(student && activeStage) &&
    activeTab === "completed" &&
    (student.status === "COMPLETED" ||
      student.completedStagesCount >= stageOrder);

  const checklistConfig =
    stageOrder === 3
      ? {
          title: "Admission document checklist",
          items: documents?.admission || [],
        }
      : stageOrder === 4
        ? {
            title: "Scholarship eligibility checklist",
            items: documents?.scholarship || [],
          }
        : null;

  const miniStops = (journey?.stages || []).map((st) => ({
    id: st.id,
    code: st.code,
    label: st.name,
    status: st.status,
    sublabel: st.sublabel,
  }));

  const viewedStage = (journey?.stages || []).find((st) => st.order === stageOrder);
  const selectedCategoryOption = normalizedCategories.find(
    (c) => c.value === draftCategoryValue,
  );
  const isSameCategory =
    Boolean(selectedCategoryOption) &&
    selectedCategoryOption.label === student?.category;
  const hasUnsavedCategory =
    Boolean(canChangeCategory && normalizedCategories.length > 0) &&
    draftCategoryValue !== currentCategoryOptionValue;

  const selectedFeeOption = feeCategories.find(
    (fc) => String(fc.id) === draftFeeCategoryValue,
  );
  const hasUnsavedFeeCategory =
    Boolean(canEditFeeCategory) &&
    draftFeeCategoryValue !== currentFeeCategoryValue;
  const isMaleGender = /^(m|male)$/i.test(String(student?.gender || "").trim());
  const showMaleGirlsFeeWarning = Boolean(
    canEditFeeCategory && isMaleGender && selectedFeeOption?.isGirlsQuota,
  );
  const missingStage7FeeCategory =
    stageOrder === 7 && canCompleteCurrentStage && !student?.feeCategoryId;

  const content = (
    <div
      ref={panelRef}
      className={
        isMobileViewport
          ? "flex h-full min-h-0 flex-col bg-surface text-ink"
          : "flex min-h-0 max-h-[calc(100vh-6.5rem)] flex-col bg-surface text-ink"
      }
    >
      {/* Header */}
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-5 py-4">
        <div className="min-w-0 flex-1 space-y-1">
          {isMobileViewport && (
            <button
              ref={mobileCloseRef}
              type="button"
              onClick={onClose}
              className="mb-2 inline-flex min-h-[44px] items-center gap-1.5 rounded-control border border-border-strong bg-surface px-3 text-sm font-medium text-ink hover:bg-surface-subtle transition-colors duration-150 cursor-pointer"
            >
              <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Back to queue</span>
            </button>
          )}
          {loading && !student ? (
            <div className="space-y-2 py-1">
              <Skeleton className="h-5 w-44" />
              <Skeleton className="h-4 w-32" />
            </div>
          ) : student ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold text-ink leading-snug">
                  {student.name}
                </h2>
                <StatusBadge
                  variant={
                    student.status === "COMPLETED"
                      ? "done"
                      : viewedStage?.status === "locked"
                        ? "locked"
                        : viewedStage?.status === "current"
                          ? "current"
                          : viewedStage?.status === "done"
                            ? "done"
                            : student.currentStage === stageOrder
                              ? "current"
                              : "locked"
                  }
                  label={
                    student.status === "COMPLETED"
                      ? "Completed"
                      : viewedStage?.status === "locked"
                        ? `Locked · Step ${student.currentStage}`
                        : `Step ${student.currentStage}`
                  }
                />
              </div>
              <p className="text-sm text-muted">
                {student.course}, {formatDepartmentLabel(student.departmentName)}
              </p>
            </>
          ) : (
            <h2 className="text-lg font-semibold text-ink leading-snug">
              Student details
            </h2>
          )}
        </div>

        {!isMobileViewport && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close student detail panel"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-control border border-border bg-surface text-muted hover:bg-surface-subtle hover:text-ink transition-colors duration-150 cursor-pointer"
          >
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Scrollable detail body */}
      <div className="min-h-0 flex-1 overflow-y-auto p-5 space-y-5">
        {loading && !student ? (
          <div className="space-y-4">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
        ) : error && !student ? (
          <ErrorState
            title="Could not load student details"
            message={error}
            retryLabel="Try again"
            onRetry={onRetry}
          />
        ) : student && journey ? (
          <>
            {/* Identity & contact details (contact shown ONLY inside this panel) */}
            <section aria-label="Student record details" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <TrackingId value={student.trackingId} />
                <span className="font-mono text-xs tabular-nums text-muted">
                  CAP: <strong className="text-ink">{student.capNumber}</strong>
                </span>
              </div>

              <dl className="grid grid-cols-1 gap-2 rounded-control border border-border bg-surface-subtle p-3.5 text-xs sm:grid-cols-2">
                <div>
                  <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">
                    Category
                  </dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    {student.category || "Not assigned"}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">
                    Admission Category
                  </dt>
                  <dd className="mt-0.5 font-mono text-ink">
                    {student.admissionCategory || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">
                    Gender
                  </dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    {formatGenderLabel(student.gender)}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">
                    Merit No
                  </dt>
                  <dd className="mt-0.5 font-mono tabular-nums text-ink">
                    {student.meritNo !== null && student.meritNo !== undefined
                      ? student.meritNo
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">
                    Merit %
                  </dt>
                  <dd className="mt-0.5 font-mono tabular-nums text-ink">
                    {student.meritPercent !== null &&
                    student.meritPercent !== undefined
                      ? `${student.meritPercent}%`
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">
                    Admission Round
                  </dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    {student.admissionRound || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">
                    Fee Category
                  </dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    {student.feeCategoryName || "To be confirmed"}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">
                    Mobile (detail only)
                  </dt>
                  <dd className="mt-0.5 flex items-center gap-1.5 font-mono text-ink">
                    <Phone size={12} strokeWidth={1.75} aria-hidden="true" />
                    <span>{student.mobile}</span>
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">
                    Email (detail only)
                  </dt>
                  <dd className="mt-0.5 flex items-center gap-1.5 font-mono text-ink break-all">
                    <Mail size={12} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
                    <span>{student.email}</span>
                  </dd>
                </div>
              </dl>
            </section>

            {/* Confirm or change category (Steps 1 & 3 only) */}
            {canChangeCategory && normalizedCategories.length > 0 && (
              <section
                aria-label="Category verification"
                className="rounded-control border border-border bg-surface p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="detail-category-select"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink"
                  >
                    <Tag size={14} strokeWidth={1.75} className="text-brand" aria-hidden="true" />
                    <span>Confirm or change category</span>
                  </label>
                  <MonoTag variant="info">STEP {stageOrder}</MonoTag>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    id="detail-category-select"
                    value={draftCategoryValue}
                    disabled={submitting}
                    onChange={(e) => setDraftCategoryValue(e.target.value)}
                    options={[
                      ...(!currentCategoryOptionValue
                        ? [{ value: "", label: "Select category" }]
                        : []),
                      ...normalizedCategories.map((cat) => ({
                        value: cat.value,
                        label: cat.label,
                      })),
                    ]}
                    className="min-w-0 flex-1"
                  />
                  <Button
                    type="button"
                    variant={hasUnsavedCategory ? "primary" : "secondary"}
                    size="sm"
                    disabled={submitting || !selectedCategoryOption}
                    onClick={() =>
                      onCategorySave(
                        student.id,
                        selectedCategoryOption?.value,
                        selectedCategoryOption?.label,
                      )
                    }
                  >
                    {isSameCategory ? "Confirm category" : "Save"}
                  </Button>
                  {hasUnsavedCategory && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={submitting}
                      onClick={() => setDraftCategoryValue(currentCategoryOptionValue)}
                    >
                      Discard
                    </Button>
                  )}
                </div>
                {hasUnsavedCategory && (
                  <p role="status" className="text-xs font-medium text-current">
                    Unsaved category change. Save or discard before marking this stage complete.
                  </p>
                )}
              </section>
            )}

            {/* Fee Category selection (Step 7 PENDING only) & Fee Breakdown (A.Y. 2025-26) */}
            {(stageOrder === 7 || student.feeSummary?.selected) && (
              <section
                aria-label="Fee category and breakdown"
                className="space-y-3"
              >
                {canEditFeeCategory && feeCategories.length > 0 && (
                  <div className="rounded-control border border-border bg-surface p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="detail-fee-category-select"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink"
                      >
                        <Tag size={14} strokeWidth={1.75} className="text-brand" aria-hidden="true" />
                        <span>Select fee category (A.Y. 2025-26)</span>
                      </label>
                      <MonoTag variant="info">STEP 7</MonoTag>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Select
                        id="detail-fee-category-select"
                        value={draftFeeCategoryValue}
                        disabled={submitting}
                        onChange={(e) => setDraftFeeCategoryValue(e.target.value)}
                        options={[
                          ...(!currentFeeCategoryValue
                            ? [{ value: "", label: "Select Fee Category..." }]
                            : []),
                          ...feeCategories.map((fc) => ({
                            value: String(fc.id),
                            label: `${fc.name} — ₹${Number(fc.totalPayable).toLocaleString("en-IN")}`,
                          })),
                        ]}
                        className="min-w-0 flex-1"
                      />
                      <Button
                        type="button"
                        variant={hasUnsavedFeeCategory ? "primary" : "secondary"}
                        size="sm"
                        disabled={submitting || !selectedFeeOption || !hasUnsavedFeeCategory}
                        onClick={() =>
                          onFeeCategorySave?.(
                            student.id,
                            selectedFeeOption?.id,
                            selectedFeeOption?.name,
                          )
                        }
                      >
                        Save
                      </Button>
                      {hasUnsavedFeeCategory && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={submitting}
                          onClick={() => setDraftFeeCategoryValue(currentFeeCategoryValue)}
                        >
                          Discard
                        </Button>
                      )}
                    </div>

                    {showMaleGirlsFeeWarning && (
                      <Alert variant="warn" title="Gender eligibility warning">
                        Recorded gender is {student.gender}, but &ldquo;{selectedFeeOption.name}&rdquo; is marked for girls ({selectedFeeOption.note || "eligible students only, as per Government GR"}). Verify eligibility before saving.
                      </Alert>
                    )}

                    {hasUnsavedFeeCategory && (
                      <p role="status" className="text-xs font-medium text-current">
                        Unsaved Fee Category change. Save or discard before marking Step 7 complete.
                      </p>
                    )}
                  </div>
                )}

                <FeeBreakdownCard feeSummary={student.feeSummary} compact />
              </section>
            )}

            {/* Primary & Secondary stage actions */}
            {(canCompleteCurrentStage || canCorrectThisStage) && (
              <section
                aria-label="Stage actions"
                className="rounded-control border border-border bg-surface-subtle p-3.5 space-y-2"
              >
                {missingStage7FeeCategory && (
                  <p role="status" className="text-xs font-medium text-current">
                    Select and save a Fee Category above before marking Step 7 complete.
                  </p>
                )}
                {canCompleteCurrentStage && (
                  <Button
                    type="button"
                    variant="primary"
                    fullWidth
                    disabled={
                      submitting ||
                      hasUnsavedCategory ||
                      hasUnsavedFeeCategory ||
                      missingStage7FeeCategory
                    }
                    onClick={onRequestComplete}
                  >
                    <CheckCircle2 size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span>Mark stage complete</span>
                  </Button>
                )}

                {canCorrectThisStage && (
                  <Button
                    type="button"
                    variant="secondary"
                    fullWidth
                    disabled={submitting}
                    onClick={onRequestCorrect}
                    className="border-danger/40 text-danger hover:bg-danger-bg"
                  >
                    <RotateCcw size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span>Correct status</span>
                  </Button>
                )}
              </section>
            )}

            {/* Stage-specific documents: interactive form & locked receipt for Step 3; checklist for Step 4 */}
            {stageOrder === 3 ? (
              <Stage3DocumentSubmission
                student={student}
                items={student.admissionDocuments || []}
                categories={categories}
                submission={student.documentSubmission || null}
                submitting={submitting}
                onFinalSubmit={onFinalDocumentSubmit}
              />
            ) : checklistConfig ? (
              <section aria-label={checklistConfig.title} className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-wider text-muted">
                    <FileText size={13} strokeWidth={1.75} aria-hidden="true" />
                    <span>{checklistConfig.title}</span>
                  </h3>
                  <span className="font-mono text-[11px] tabular-nums text-muted">
                    {checklistConfig.items.length} items
                  </span>
                </div>

                {checklistConfig.items.length === 0 ? (
                  <p className="rounded-control border border-border bg-surface-subtle px-3.5 py-3 text-xs text-muted">
                    {student.category
                      ? "No documents listed for this category."
                      : "Assign a category to load category-specific documents."}
                  </p>
                ) : (
                  <ul className="divide-y divide-border rounded-control border border-border bg-surface">
                    {checklistConfig.items.map((item) => (
                      <li key={item.name} className="px-3.5 py-2.5 text-xs space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-medium text-ink">{item.name}</span>
                          {item.isConditional && (
                            <MonoTag variant="neutral">IF APPLICABLE</MonoTag>
                          )}
                        </div>
                        {item.note && (
                          <p className="text-muted">{item.note}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ) : null}

            {/* Mini 10-stage journey overview */}
            <section aria-label="Student route progress" className="space-y-3">
              <h3 className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted">
                Admission route (Steps 1–10)
              </h3>
              <div className="rounded-control border border-border bg-surface p-3.5">
                <RouteLine
                  stops={miniStops}
                  orientation="vertical"
                  theme="light"
                  showStatusIcons
                  ariaLabel="Student 10-stage progress"
                />
              </div>
            </section>

            {/* Stage history list */}
            <section aria-label="Stage history" className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted">
                  Stage history
                </h3>
                <span className="font-mono text-[11px] tabular-nums text-muted">
                  {history.length} {history.length === 1 ? "entry" : "entries"}
                </span>
              </div>

              {history.length === 0 ? (
                <p className="rounded-control border border-border bg-surface-subtle px-3.5 py-3 text-xs text-muted">
                  No stage completions or edits recorded yet.
                </p>
              ) : (
                <ul className="space-y-2">
                  {history.map((entry) => (
                    <li
                      key={entry.id}
                      className="rounded-control border border-border bg-surface px-3.5 py-2.5 text-xs space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <MonoTag variant={historyTagVariant(entry)}>
                          {historyTagText(entry)}
                        </MonoTag>
                        <span className="font-mono text-[11px] tabular-nums text-muted">
                          {entry.timestampLabel}
                        </span>
                      </div>
                      <p className="font-medium text-ink">
                        {formatHistoryAction(entry)}
                      </p>
                      <p className="text-muted">By {entry.performedBy}</p>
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
        ) : null}
      </div>
    </div>
  );

  const panelName = student?.name || "selected student";

  if (isMobileViewport) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Student detail for ${panelName}`}
        className="fixed inset-0 z-40 flex flex-col overflow-hidden bg-surface lg:hidden"
      >
        {content}
      </div>
    );
  }

  return (
    <aside
      aria-label={`Student detail for ${panelName}`}
      className="hidden lg:block lg:col-span-5"
    >
      <div className="sticky top-20 max-h-[calc(100vh-6.5rem)] overflow-hidden rounded-panel border border-border bg-surface shadow-card flex flex-col">
        {content}
      </div>
    </aside>
  );
}
