import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Navigation,
  Phone,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { StudentLayout } from "../../components/layout/StudentLayout.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { ErrorState } from "../../components/ui/ErrorState.jsx";
import { FloorBadge } from "../../components/ui/FloorBadge.jsx";
import { IconTile } from "../../components/ui/IconTile.jsx";
import { MonoTag } from "../../components/ui/MonoTag.jsx";
import { RouteLine } from "../../components/ui/RouteLine.jsx";
import { SectionTitle } from "../../components/ui/SectionTitle.jsx";
import { SegmentedControl } from "../../components/ui/SegmentedControl.jsx";
import { Skeleton } from "../../components/ui/Skeleton.jsx";
import { StatusBadge } from "../../components/ui/StatusBadge.jsx";
import { useToast } from "../../components/ui/Toast.jsx";
import { TrackingId } from "../../components/ui/TrackingId.jsx";
import {
  buildStudentJourney,
  DEMO_COORDINATOR_PHONE,
  DEMO_COORDINATOR_TEL,
  formatMinutesAsIstTime,
  PREVIEW_SAMPLE_STUDENT,
} from "../../demo/demoData.js";
import { useDocumentTitle } from "../../hooks/useDocumentTitle.js";

const SCENARIO_OPTIONS = [
  { value: "step1", label: "Step 1" },
  { value: "step4", label: "Step 4" },
  { value: "step10", label: "Step 10" },
  { value: "completed", label: "Completed" },
];

const VIEW_STATE_OPTIONS = [
  { value: "live", label: "Live" },
  { value: "loading", label: "Skeleton" },
  { value: "error", label: "Error" },
];

function scenarioToState(scenario) {
  if (scenario === "completed") {
    return { currentStage: 10, completed: true };
  }
  const match = /^step(\d+)$/i.exec(String(scenario || ""));
  if (match) {
    const num = Math.min(10, Math.max(1, Number(match[1])));
    return { currentStage: num, completed: false };
  }
  return { currentStage: 4, completed: false };
}

function deriveScenarioKey(currentStage, completed) {
  if (completed) return "completed";
  if (currentStage === 1) return "step1";
  if (currentStage === 4) return "step4";
  if (currentStage === 10) return "step10";
  return "";
}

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
    <div className="space-y-4" aria-label="Loading student progress">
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

export default function StudentJourneyPreviewPage() {
  useDocumentTitle("Student Journey Preview");
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const initialScenario = searchParams.get("scenario") || "step4";
  const initial = scenarioToState(initialScenario);

  const [currentStage, setCurrentStage] = useState(initial.currentStage);
  const [completed, setCompleted] = useState(initial.completed);
  const [extraTimestamps, setExtraTimestamps] = useState({});
  const [flashKey, setFlashKey] = useState(0);
  const [viewMode, setViewMode] = useState("live");
  const [controlsOpen, setControlsOpen] = useState(true);
  const [reducedPreview, setReducedPreview] = useState(false);

  useEffect(() => {
    const param = searchParams.get("scenario");
    if (param) {
      const next = scenarioToState(param);
      setCurrentStage(next.currentStage);
      setCompleted(next.completed);
      setExtraTimestamps({});
      setViewMode("live");
    }
  }, [searchParams]);

  const journey = useMemo(
    () =>
      buildStudentJourney(PREVIEW_SAMPLE_STUDENT, {
        currentStage,
        completed,
        extraTimestamps,
      }),
    [currentStage, completed, extraTimestamps],
  );

  const routeStops = useMemo(
    () =>
      journey.stages.map((stage) => ({
        id: stage.id,
        code: stage.code,
        label: stage.name,
        status: stage.status,
        sublabel: stage.sublabel,
      })),
    [journey.stages],
  );

  const activeScenarioValue = deriveScenarioKey(currentStage, completed);
  const activeStage = journey.currentStageObj;

  function handleScenarioChange(nextScenario) {
    const next = scenarioToState(nextScenario);
    setCurrentStage(next.currentStage);
    setCompleted(next.completed);
    setExtraTimestamps({});
    setViewMode("live");
    setFlashKey((k) => k + 1);
    setSearchParams({ scenario: nextScenario }, { replace: true });
  }

  function handleSimulateConfirm() {
    if (completed) return;

    const confirmedStep = currentStage;
    const timestamp = formatMinutesAsIstTime(10 * 60 + 12 + confirmedStep * 16);

    setExtraTimestamps((prev) => ({
      ...prev,
      [confirmedStep]: timestamp,
    }));

    if (confirmedStep >= 10) {
      setCompleted(true);
    } else {
      setCurrentStage(confirmedStep + 1);
    }

    setFlashKey((k) => k + 1);
    setViewMode("live");
    showToast({
      variant: "success",
      title: `Step ${confirmedStep} confirmed by staff`,
      message:
        confirmedStep >= 10
          ? "All 10 stages completed. Institute ID Card collected."
          : `Unlocked Step ${confirmedStep + 1}.`,
    });
  }

  function handleResetPreview() {
    handleScenarioChange("step1");
  }

  const headerRight = (
    <span
      className="inline-flex min-h-[44px] items-center gap-2 font-mono text-xs text-muted"
      aria-label="Status updated just now"
    >
      <span className="h-2 w-2 rounded-full bg-bar-done" aria-hidden="true" />
      <span>Updated just now</span>
    </span>
  );

  const topBanner = (
    <div className="border-b border-info/20 bg-info-bg px-4 py-2 text-center text-xs text-ink">
      <span className="inline-flex flex-wrap items-center justify-center gap-2">
        <MonoTag variant="info">DEMO DATA</MonoTag>
        <span>Not connected to the server.</span>
      </span>
    </div>
  );

  return (
    <StudentLayout
      compactBrand
      brandTo="/preview"
      containerClass="max-w-[480px]"
      topBanner={topBanner}
      headerRight={headerRight}
    >
      <div className={`space-y-5 ${reducedPreview ? "reduce-motion-preview" : ""}`}>
        {viewMode === "loading" ? (
          <JourneySkeleton />
        ) : viewMode === "error" ? (
          <ErrorState
            title="Unable to load admission progress"
            message="We could not load your progress."
            retryLabel="Try again"
            onRetry={() => setViewMode("live")}
          />
        ) : (
          <>
            {/* 1. Identity & Progress Block */}
            <section
              aria-label="Student identity and overall progress"
              className="rounded-panel border border-border bg-surface p-5 shadow-card space-y-4"
            >
              <div className="space-y-1">
                <h1 className="text-xl font-semibold tracking-tight text-ink">
                  {journey.student.name}
                </h1>
                <p className="text-sm text-muted">
                  {journey.student.course}, {journey.student.departmentName}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <TrackingId
                  value={journey.student.trackingId}
                  className="max-w-full"
                />
                <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
                  Category: {journey.student.category}
                </span>
              </div>

              <div className="border-t border-border pt-3.5">
                <SegmentedStageBar
                  currentStage={journey.currentStageNumber}
                  completed={journey.completed}
                  stageName={activeStage?.name || "Institute ID Card"}
                />
              </div>
            </section>

            {/* 2. Current Stage Hero (or Completed Hero) */}
            {journey.completed ? (
              <section
                key={`done-${flashKey}`}
                aria-label="Admission completion confirmation"
                className="animate-hero-crossfade rounded-panel border border-border border-t-[3px] border-t-bar-done bg-surface p-5 shadow-card space-y-4"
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
                        {journey.student.trackingId}
                      </span>
                      .
                    </p>
                  </div>
                </div>
              </section>
            ) : (
              <section
                key={`stage-${activeStage.id}`}
                aria-label={`Current stage: Step ${activeStage.id}, ${activeStage.name}`}
                className="animate-hero-crossfade rounded-panel border border-border border-t-[3px] border-t-signal bg-surface p-5 shadow-card space-y-4"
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

                {/* How to get there */}
                <div className="border-t border-border pt-3.5 space-y-1.5">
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
                    <MonoTag variant="info">SAMPLE</MonoTag>
                  </div>
                  <p className="text-sm text-ink leading-relaxed">
                    {activeStage.directionText}
                  </p>
                  <p className="text-xs text-muted">
                    {activeStage.unconfirmedNote}
                  </p>
                </div>

                {/* What to bring (Step 3 checklist) */}
                {activeStage.checklist && (
                  <div className="border-t border-border pt-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <ClipboardCheck
                        size={15}
                        strokeWidth={1.75}
                        className="text-brand shrink-0"
                        aria-hidden="true"
                      />
                      <h3 className="text-sm font-semibold text-ink">
                        What to bring
                      </h3>
                      <MonoTag variant="info">SAMPLE</MonoTag>
                      <span className="text-xs text-muted">
                        ({activeStage.checklist.category})
                      </span>
                    </div>

                    <ul className="space-y-1.5 text-sm text-ink">
                      {activeStage.checklist.items.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <span
                            aria-hidden="true"
                            className="mt-2 h-1.5 w-1.5 rounded-full bg-brand shrink-0"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>

                    <p className="rounded-control border border-border bg-surface-subtle px-3 py-2 text-xs text-muted">
                      {activeStage.checklist.note}
                    </p>
                  </div>
                )}

                {/* Coordinator Call Help */}
                <div className="border-t border-border pt-3.5 space-y-2">
                  <Button
                    as="a"
                    href={DEMO_COORDINATOR_TEL}
                    variant="secondary"
                    fullWidth
                  >
                    <Phone size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span>Call the Admission Coordinator</span>
                  </Button>
                  <p className="text-xs text-muted">
                    If you are lost or stuck, call for help:{" "}
                    <span className="font-mono font-medium text-ink whitespace-nowrap">
                      {DEMO_COORDINATOR_PHONE}
                    </span>
                  </p>
                </div>
              </section>
            )}

            {/* 3. Full 10-Stage Vertical Route */}
            <section
              aria-label="Your ten-stage route"
              className="rounded-panel border border-border bg-surface p-5 shadow-card space-y-4"
            >
              <SectionTitle
                title="Your route"
                description="All 10 campus admission stages in sequence."
              />

              <RouteLine
                stops={routeStops}
                orientation="vertical"
                theme="light"
                showStatusIcons
                reducedMotionOverride={reducedPreview}
                ariaLabel="Your ten admission steps"
              />
            </section>

            {/* 4. Calm Footer Note */}
            <footer className="rounded-control border border-border bg-surface-subtle px-4 py-3 text-xs text-muted flex items-start gap-2.5">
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
            </footer>
          </>
        )}

        {/* 5. Collapsible Preview Controls (Not part of production student view) */}
        <section
          aria-label="Preview controls"
          className="rounded-panel border border-dashed border-border-strong bg-surface p-4 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted">
                PREVIEW CONTROLS, not part of the final app
              </p>
            </div>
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
            <div className="space-y-4 border-t border-border pt-4">
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-ink">Scenario</p>
                <SegmentedControl
                  label="Preview scenario"
                  options={SCENARIO_OPTIONS}
                  value={activeScenarioValue}
                  onChange={handleScenarioChange}
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  onClick={handleSimulateConfirm}
                  disabled={journey.completed}
                >
                  Simulate staff confirmation
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleResetPreview}
                >
                  <RotateCcw size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>Reset</span>
                </Button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-ink">View state</p>
                  <SegmentedControl
                    label="Preview view state"
                    options={VIEW_STATE_OPTIONS}
                    value={viewMode}
                    onChange={setViewMode}
                  />
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant={reducedPreview ? "primary" : "secondary"}
                  aria-pressed={reducedPreview}
                  onClick={() => setReducedPreview((prev) => !prev)}
                >
                  {reducedPreview ? "Reduced motion: ON" : "Preview reduced motion"}
                </Button>
              </div>
            </div>
          )}
        </section>
      </div>
    </StudentLayout>
  );
}
