import {
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  RotateCcw,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { StudentJourneyView } from "../../components/student/StudentJourneyView.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { MonoTag } from "../../components/ui/MonoTag.jsx";
import { SegmentedControl } from "../../components/ui/SegmentedControl.jsx";
import { useToast } from "../../components/ui/Toast.jsx";
import {
  buildStudentJourney,
  DEMO_COORDINATOR_PHONE,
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
  const rawActiveStage = journey.currentStageObj;

  const activeStageProps = rawActiveStage
    ? {
        order: rawActiveStage.id,
        code: rawActiveStage.code,
        name: rawActiveStage.name,
        floorCode: rawActiveStage.floorCode,
        floorDisplay: rawActiveStage.floorDisplay,
        directionText: rawActiveStage.directionText,
        unconfirmedNote: rawActiveStage.unconfirmedNote,
      }
    : null;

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

  const topBanner = (
    <div className="border-b border-info/20 bg-info-bg px-4 py-2 text-center text-xs text-ink">
      <span className="inline-flex flex-wrap items-center justify-center gap-2">
        <MonoTag variant="info">DEMO DATA</MonoTag>
        <span>Not connected to the server.</span>
      </span>
    </div>
  );

  const checklistSlot =
    rawActiveStage?.checklist && (
      <div className="border-t border-border pt-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <ClipboardCheck
            size={15}
            strokeWidth={1.75}
            className="text-brand shrink-0"
            aria-hidden="true"
          />
          <h3 className="text-sm font-semibold text-ink">What to bring</h3>
          <MonoTag variant="info">SAMPLE</MonoTag>
          <span className="text-xs text-muted">
            ({rawActiveStage.checklist.category})
          </span>
        </div>

        <ul className="space-y-1.5 text-sm text-ink">
          {rawActiveStage.checklist.items.map((item) => (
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
          {rawActiveStage.checklist.note}
        </p>
      </div>
    );

  const previewControls = (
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
              onClick={() => handleScenarioChange("step1")}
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
  );

  return (
    <StudentJourneyView
      student={{
        name: journey.student.name,
        course: journey.student.course,
        departmentName: journey.student.departmentName,
        categoryName: journey.student.category,
        trackingId: journey.student.trackingId,
      }}
      completed={journey.completed}
      currentStageOrder={journey.currentStageNumber}
      activeStage={activeStageProps}
      stages={routeStops}
      coordinatorPhone={DEMO_COORDINATOR_PHONE}
      loading={viewMode === "loading"}
      error={viewMode === "error" ? "We could not load your progress." : null}
      flashKey={flashKey}
      reducedMotionOverride={reducedPreview}
      onRetry={() => setViewMode("live")}
      topBanner={topBanner}
      brandTo="/preview"
      directionBadge={<MonoTag variant="info">SAMPLE</MonoTag>}
      checklistSlot={checklistSlot}
      previewControls={previewControls}
    />
  );
}
