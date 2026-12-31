import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  HelpCircle,
  Navigation,
  Phone,
  RefreshCw,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { StudentLayout } from "../layout/StudentLayout.jsx";
import { Button } from "../ui/Button.jsx";
import { ErrorState } from "../ui/ErrorState.jsx";
import { FeeBreakdownCard } from "../ui/FeeBreakdownCard.jsx";
import { FloorBadge } from "../ui/FloorBadge.jsx";
import { IconTile } from "../ui/IconTile.jsx";
import { RouteLine } from "../ui/RouteLine.jsx";
import { SectionTitle } from "../ui/SectionTitle.jsx";
import { Skeleton } from "../ui/Skeleton.jsx";
import { StatusBadge } from "../ui/StatusBadge.jsx";
import { TrackingId } from "../ui/TrackingId.jsx";
import { formatDepartmentLabel, formatGenderLabel } from "../../lib/staffFormatters.js";
import { DocumentChecklist, resolveChecklistItems } from "./DocumentChecklist.jsx";

function SegmentedStageBar({ currentStage, completed, stageName }) {
  const doneCount = completed ? 10 : Math.max(0, currentStage - 1);
  const valueText = completed
    ? "10 of 10 steps complete. Admission complete."
    : `Step ${currentStage} of 10: ${stageName}`;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-mono text-xs font-medium tabular-nums text-ink">
          {completed ? "10 of 10 complete" : `Step ${currentStage} of 10`}
        </span>
        <span className="font-mono text-[11px] tabular-nums text-muted">
          {completed
            ? "100% finished"
            : `${doneCount} completed · ${10 - doneCount} remaining`}
        </span>
      </div>

      <div
        role="progressbar"
        aria-label="Admission step progress"
        aria-valuemin={0}
        aria-valuemax={10}
        aria-valuenow={doneCount}
        aria-valuetext={valueText}
        className="flex w-full gap-1"
      >
        {Array.from({ length: 10 }, (_, idx) => {
          const stepNumber = idx + 1;
          const isDone = completed || stepNumber < currentStage;
          const isCurrent = !completed && stepNumber === currentStage;

          return (
            <span
              key={stepNumber}
              aria-hidden="true"
              className={`h-2.5 flex-1 rounded-full transition-colors duration-300 ease-[var(--ease-out)] ${
                isDone
                  ? "bg-bar-done"
                  : isCurrent
                    ? "bg-signal"
                    : "border border-border bg-locked-bg"
              }`}
            />
          );
        })}
      </div>
    </div>
  );
}

function JourneySkeleton() {
  return (
    <div className="space-y-4" aria-label="Loading admission progress">
      <div className="rounded-panel border border-border bg-surface p-5 shadow-card space-y-4">
        <div className="space-y-2">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-56" />
        </div>
        <Skeleton className="h-11 w-44" />
        <div className="space-y-2 pt-1">
          <Skeleton className="h-3.5 w-28" />
          <Skeleton className="h-2.5 w-full" />
        </div>
      </div>

      <div className="rounded-panel border border-border bg-surface p-5 shadow-card space-y-4">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>

      <div className="rounded-panel border border-border bg-surface p-5 shadow-card space-y-3">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-6 w-full" />
        <Skeleton className="h-6 w-full" />
        <Skeleton className="h-6 w-full" />
      </div>
    </div>
  );
}

function isPhoneConfirmed(phone) {
  const val = String(phone || "").trim();
  return Boolean(val) && val.toLowerCase() !== "to be confirmed";
}

export function StudentJourneyView({
  student,
  feeSummary = null,
  completed = false,
  currentStageOrder = 1,
  activeStage = null,
  stages = [],
  documents = null,
  categoryConfirmed = true,
  coordinatorPhone = null,
  loading = false,
  error = null,
  reconnecting = false,
  statusAnnouncement = "",
  flashKey = 0,
  reducedMotionOverride = false,
  onRetry,
  onSignOut,
  topBanner = null,
  brandTo = "/",
  directionBadge = null,
  checklistSlot = null,
  previewControls = null,
}) {
  // Visual-only checklist state; intentionally kept in memory and never persisted.
  const [checkedMap, setCheckedMap] = useState({});
  const [openRouteDocs, setOpenRouteDocs] = useState({});
  const prevStageStatusesRef = useRef({});

  useEffect(() => {
    const prev = prevStageStatusesRef.current;
    const nextMap = {};
    const toCollapse = [];

    for (const st of stages) {
      nextMap[st.id] = st.status;
      if ((st.id === 3 || st.id === 4) && prev[st.id] && prev[st.id] !== "done" && st.status === "done") {
        toCollapse.push(st.id);
      }
    }

    prevStageStatusesRef.current = nextMap;
    if (toCollapse.length > 0) {
      setOpenRouteDocs((cur) => {
        const updated = { ...cur };
        for (const id of toCollapse) {
          updated[id] = false;
        }
        return updated;
      });
    }
  }, [stages]);

  function handleToggleCheck(key) {
    setCheckedMap((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  }

  function handleToggleRouteDoc(stageId) {
    setOpenRouteDocs((prev) => ({
      ...prev,
      [stageId]: !prev[stageId],
    }));
  }

  const admissionItems = resolveChecklistItems({
    kind: "admission",
    documents,
    categoryConfirmed,
  });
  const scholarshipItems = resolveChecklistItems({
    kind: "scholarship",
    documents,
    categoryConfirmed,
  });

  const phoneAvailable = isPhoneConfirmed(coordinatorPhone);
  const telHref = phoneAvailable
    ? `tel:${String(coordinatorPhone).replace(/\s+/g, "")}`
    : null;

  const activeChecklist =
    !completed && activeStage?.order === 3 && (admissionItems.length > 0 || (documents && !categoryConfirmed)) ? (
      <DocumentChecklist
        kind="admission"
        title="What to bring"
        items={admissionItems}
        categoryConfirmed={categoryConfirmed}
        checkedMap={checkedMap}
        onToggleItem={handleToggleCheck}
      />
    ) : !completed && activeStage?.order === 4 && (scholarshipItems.length > 0 || (documents && !categoryConfirmed)) ? (
      <DocumentChecklist
        kind="scholarship"
        title="Documents for scholarship verification"
        items={scholarshipItems}
        categoryConfirmed={categoryConfirmed}
        checkedMap={checkedMap}
        onToggleItem={handleToggleCheck}
      />
    ) : null;

  const routeStopsWithDocs = stages.map((st) => {
    if ((st.id !== 3 && st.id !== 4) || st.status === "current" || !documents) {
      return st;
    }

    const kind = st.id === 3 ? "admission" : "scholarship";
    const items = kind === "admission" ? admissionItems : scholarshipItems;
    if (items.length === 0) {
      return st;
    }

    const isExpanded = Boolean(openRouteDocs[st.id]);
    const regionId = `route-stage-${st.id}-docs`;

    return {
      ...st,
      extra: (
        <div className="space-y-2">
          <button
            type="button"
            aria-expanded={isExpanded}
            aria-controls={regionId}
            onClick={() => handleToggleRouteDoc(st.id)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-control border border-border-strong bg-surface-subtle px-3 text-xs font-medium text-ink transition-colors duration-150 hover:bg-locked-bg cursor-pointer"
          >
            <FileText size={14} strokeWidth={1.75} className="text-brand shrink-0" aria-hidden="true" />
            <span>Documents</span>
            {isExpanded ? (
              <ChevronUp size={14} strokeWidth={1.75} className="text-muted shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown size={14} strokeWidth={1.75} className="text-muted shrink-0" aria-hidden="true" />
            )}
          </button>

          {isExpanded && (
            <div
              id={regionId}
              role="region"
              aria-label={
                kind === "admission"
                  ? "Step 3 admission documents"
                  : "Step 4 scholarship documents"
              }
            >
              <DocumentChecklist
                kind={kind}
                items={items}
                categoryConfirmed={categoryConfirmed}
                checkedMap={checkedMap}
                onToggleItem={handleToggleCheck}
                embedded={false}
              />
            </div>
          )}
        </div>
      ),
    };
  });

  const headerRight = (
    <div className="flex min-w-0 max-w-full flex-wrap items-center gap-x-2 gap-y-1">
      <span
        className="inline-flex min-h-[36px] min-w-0 items-center gap-1.5 font-mono text-xs text-muted whitespace-nowrap"
        aria-label="Status updated just now"
      >
        <span
          className={`h-2 w-2 shrink-0 rounded-full ${
            reconnecting ? "bg-bar-current" : "bg-bar-done"
          }`}
          aria-hidden="true"
        />
        <span>{reconnecting ? "Reconnecting..." : "Updated just now"}</span>
      </span>

      {onSignOut && (
        <Button type="button" variant="ghost" size="sm" onClick={onSignOut}>
          Not you?
        </Button>
      )}
    </div>
  );

  return (
    <StudentLayout
      compactBrand
      brandTo={brandTo}
      containerClass="max-w-[480px]"
      topBanner={topBanner}
      headerRight={headerRight}
    >
      <div
        className={`space-y-5 ${
          reducedMotionOverride ? "reduce-motion-preview" : ""
        }`}
      >
        <div aria-live="polite" className="sr-only">
          {statusAnnouncement}
        </div>

        {reconnecting && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-control border border-current/25 bg-current-bg px-3.5 py-2 text-xs font-medium text-current flex items-center gap-2"
          >
            <RefreshCw size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Reconnecting... Showing your last saved progress.</span>
          </div>
        )}

        {loading ? (
          <JourneySkeleton />
        ) : error ? (
          <ErrorState
            title="Unable to load admission progress"
            message={error || "We could not load your progress."}
            retryLabel="Try again"
            onRetry={onRetry}
          />
        ) : (
          student && (
            <>
              {/* 1. Identity & Progress Block */}
              <section
                aria-label="Student identity and overall progress"
                className="scroll-mt-[calc(var(--student-header-height,72px)+12px)] rounded-panel border border-border bg-surface p-5 shadow-card space-y-4"
              >
                <div className="space-y-1">
                  <h1 className="text-xl font-semibold tracking-tight text-ink break-words [overflow-wrap:anywhere]">
                    {student.name}
                  </h1>
                  <p className="text-sm text-muted break-words">
                    {student.course}, {formatDepartmentLabel(student.departmentName)}
                  </p>
                </div>

                <div className="space-y-3">
                  <TrackingId
                    value={student.trackingId}
                    className="max-w-full"
                  />

                  <dl className="grid grid-cols-2 gap-2.5 rounded-control border border-border bg-surface-subtle p-3 text-xs">
                    {student.categoryName && (
                      <div className="col-span-2 sm:col-span-1">
                        <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">
                          Category
                        </dt>
                        <dd className="mt-0.5 font-medium text-ink">
                          {student.categoryName}
                        </dd>
                        {!categoryConfirmed && (
                          <dd className="mt-0.5 text-[11px] text-muted">
                            From your admission record. Staff will confirm it at
                            Reception.
                          </dd>
                        )}
                      </div>
                    )}
                    <div className={student.categoryName ? "" : "col-span-2 sm:col-span-1"}>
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
                    <div className="col-span-2 sm:col-span-1">
                      <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">
                        Admission Round
                      </dt>
                      <dd className="mt-0.5 font-medium text-ink">
                        {student.admissionRound || "—"}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="border-t border-border pt-3.5">
                  <SegmentedStageBar
                    currentStage={currentStageOrder}
                    completed={completed}
                    stageName={activeStage?.name || "Institute ID Card"}
                  />
                </div>
              </section>

              {/* 2. Current Stage Hero (or Completed Hero) */}
              {completed ? (
                <section
                  key={`done-${flashKey}`}
                  aria-label="Admission completion confirmation"
                  className="scroll-mt-[calc(var(--student-header-height,72px)+12px)] animate-hero-crossfade rounded-panel border border-border border-t-[3px] border-t-bar-done bg-surface p-5 shadow-card space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-done">
                      JOURNEY COMPLETE
                    </span>
                    <StatusBadge
                      variant="done"
                      label="Admission complete"
                      flashKey={flashKey}
                    />
                  </div>

                  <div className="flex items-start gap-3.5">
                    <IconTile icon={CheckCircle2} tone="done" />
                    <div className="min-w-0 flex-1 space-y-1">
                      <h2 className="text-lg font-semibold text-ink leading-snug">
                        Admission complete. You have collected your Institute ID
                        Card.
                      </h2>
                      <p className="text-sm text-muted">
                        All 10 campus admission stages are confirmed for{" "}
                        <span className="font-mono text-xs text-ink">
                          {student.trackingId}
                        </span>
                        .
                      </p>
                    </div>
                  </div>
                </section>
              ) : (
                activeStage && (
                  <section
                    key={`stage-${activeStage.order}`}
                    aria-label={`Current stage: Step ${activeStage.order}, ${activeStage.name}`}
                    className="scroll-mt-[calc(var(--student-header-height,72px)+12px)] animate-hero-crossfade rounded-panel border border-border border-t-[3px] border-t-signal bg-surface p-5 shadow-card space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-wider text-current">
                        <span
                          className="h-2 w-2 rounded-full bg-signal"
                          aria-hidden="true"
                        />
                        YOU ARE HERE
                      </span>
                      <StatusBadge
                        variant="current"
                        label="Waiting for staff confirmation"
                        flashKey={flashKey}
                      />
                    </div>

                    <div className="space-y-2.5">
                      <h2 className="flex flex-wrap items-baseline gap-2.5 text-xl font-semibold tracking-tight text-ink leading-snug">
                        <span className="font-mono text-lg font-medium text-current tabular-nums">
                          {activeStage.code}
                        </span>
                        <span>{activeStage.name}</span>
                      </h2>
                      <div>
                        <FloorBadge
                          floor={activeStage.floorCode}
                          label={activeStage.floorDisplay}
                        />
                      </div>
                    </div>

                    {/* Primary focus: How to get there */}
                    <div className="rounded-control border border-border bg-surface-subtle p-3.5 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Navigation
                          size={15}
                          strokeWidth={1.75}
                          className="text-brand shrink-0"
                          aria-hidden="true"
                        />
                        <h3 className="text-sm font-semibold text-ink">
                          How to get there
                        </h3>
                        {directionBadge}
                      </div>
                      {activeStage.directionText && (
                        <p className="text-sm font-medium text-ink leading-relaxed">
                          {activeStage.directionText}
                        </p>
                      )}
                      {activeStage.unconfirmedNote && (
                        <p className="text-xs text-muted">
                          {activeStage.unconfirmedNote}
                        </p>
                      )}
                      {activeStage.step3Note && (
                        <p className="rounded-tag border border-border bg-surface px-3 py-2 text-xs text-ink">
                          {activeStage.step3Note}
                        </p>
                      )}
                    </div>

                    {checklistSlot || activeChecklist}
                  </section>
                )
              )}

              {/* 3. Full 10-Stage Vertical Route */}
              <section
                aria-label="Your ten-stage route"
                className="scroll-mt-[calc(var(--student-header-height,72px)+12px)] rounded-panel border border-border bg-surface p-5 shadow-card space-y-4"
              >
                <SectionTitle
                  title="Your route"
                  description="All 10 campus admission stages in sequence."
                />

                <RouteLine
                  stops={routeStopsWithDocs}
                  orientation="vertical"
                  theme="light"
                  showStatusIcons
                  reducedMotionOverride={reducedMotionOverride}
                  ariaLabel="Your ten admission steps"
                />
              </section>

              {/* Fee Breakdown (A.Y. 2025-26, display only) */}
              <section
                aria-label="Fee breakdown"
                className="scroll-mt-[calc(var(--student-header-height,72px)+12px)] rounded-panel border border-border bg-surface p-5 shadow-card space-y-3"
              >
                <SectionTitle
                  title="Fee details"
                  description="Selected at Step 7 (Fees Payment). Display only."
                />
                <FeeBreakdownCard
                  feeSummary={feeSummary}
                  title="Tuition & insurance breakdown"
                />
              </section>

              {/* 4. Calm Auto-Update Note */}
              <div className="rounded-control border border-border bg-surface-subtle px-4 py-3 text-xs text-muted flex items-start gap-2.5">
                <RefreshCw
                  size={14}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0 text-brand"
                  aria-hidden="true"
                />
                <p>
                  This page updates automatically. Do not close it; staff will
                  confirm each step.
                </p>
              </div>

              {/* 5. Need Help Footer Section */}
              <section
                aria-label="Need help"
                className="scroll-mt-[calc(var(--student-header-height,72px)+12px)] rounded-panel border border-border bg-surface p-5 shadow-card space-y-3"
              >
                <div className="flex items-center gap-2">
                  <HelpCircle
                    size={17}
                    strokeWidth={1.75}
                    className="text-brand shrink-0"
                    aria-hidden="true"
                  />
                  <h2 className="text-base font-semibold text-ink">
                    Need help?
                  </h2>
                </div>

                {phoneAvailable && (
                  <Button
                    as="a"
                    href={telHref}
                    variant="secondary"
                    fullWidth
                  >
                    <Phone
                      size={16}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>Call the Admission Coordinator</span>
                  </Button>
                )}

                <p className="text-sm font-medium text-ink">
                  Ask at the Reception desk on the Ground Floor.
                </p>
                <p className="text-xs text-muted leading-relaxed">
                  We never store or display your phone number or personal contact
                  details on this page.
                </p>
              </section>
            </>
          )
        )}

        {previewControls}
      </div>
    </StudentLayout>
  );
}
