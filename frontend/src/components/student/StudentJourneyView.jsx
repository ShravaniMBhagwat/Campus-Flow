import {
  CheckCircle2,
  Navigation,
  Phone,
  RefreshCw,
} from "lucide-react";
import { StudentLayout } from "../layout/StudentLayout.jsx";
import { Button } from "../ui/Button.jsx";
import { ErrorState } from "../ui/ErrorState.jsx";
import { FloorBadge } from "../ui/FloorBadge.jsx";
import { IconTile } from "../ui/IconTile.jsx";
import { RouteLine } from "../ui/RouteLine.jsx";
import { SectionTitle } from "../ui/SectionTitle.jsx";
import { Skeleton } from "../ui/Skeleton.jsx";
import { StatusBadge } from "../ui/StatusBadge.jsx";
import { TrackingId } from "../ui/TrackingId.jsx";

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
  completed = false,
  currentStageOrder = 1,
  activeStage = null,
  stages = [],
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
  const phoneAvailable = isPhoneConfirmed(coordinatorPhone);
  const telHref = phoneAvailable
    ? `tel:${String(coordinatorPhone).replace(/\s+/g, "")}`
    : null;

  const headerRight = (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <span
        className="inline-flex min-h-[44px] items-center gap-2 font-mono text-xs text-muted"
        aria-label="Status updated just now"
      >
        <span
          className={`h-2 w-2 rounded-full ${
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
                className="rounded-panel border border-border bg-surface p-5 shadow-card space-y-4"
              >
                <div className="space-y-1">
                  <h1 className="text-xl font-semibold tracking-tight text-ink">
                    {student.name}
                  </h1>
                  <p className="text-sm text-muted">
                    {student.course}, {student.departmentName}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <TrackingId
                    value={student.trackingId}
                    className="max-w-full"
                  />
                  {student.categoryName && (
                    <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
                      Category: {student.categoryName}
                    </span>
                  )}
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
                        {directionBadge}
                      </div>
                      {activeStage.directionText && (
                        <p className="text-sm text-ink leading-relaxed">
                          {activeStage.directionText}
                        </p>
                      )}
                      {activeStage.unconfirmedNote && (
                        <p className="text-xs text-muted">
                          {activeStage.unconfirmedNote}
                        </p>
                      )}
                      {activeStage.step3Note && (
                        <p className="rounded-control border border-border bg-surface-subtle px-3 py-2 text-xs text-ink">
                          {activeStage.step3Note}
                        </p>
                      )}
                    </div>

                    {checklistSlot}

                    {/* Coordinator Call Help */}
                    <div className="border-t border-border pt-3.5 space-y-2">
                      {phoneAvailable ? (
                        <>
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
                          <p className="text-xs text-muted">
                            If you are lost or stuck, call for help:{" "}
                            <span className="font-mono font-medium text-ink whitespace-nowrap">
                              {coordinatorPhone}
                            </span>
                          </p>
                        </>
                      ) : (
                        <p className="text-xs text-muted">
                          Ask at the Reception desk if you need help.
                        </p>
                      )}
                    </div>
                  </section>
                )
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
                  stops={stages}
                  orientation="vertical"
                  theme="light"
                  showStatusIcons
                  reducedMotionOverride={reducedMotionOverride}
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
          )
        )}

        {previewControls}
      </div>
    </StudentLayout>
  );
}
