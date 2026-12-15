import { ChevronDown, ChevronUp, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { SkipLink } from "../../components/layout/SkipLink.jsx";
import { Alert } from "../../components/ui/Alert.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { MonoTag } from "../../components/ui/MonoTag.jsx";
import { TextField } from "../../components/ui/TextField.jsx";
import {
  lookupStudentEntry,
  getTestEntries,
  normalizeCapNumber,
  validateStudentEntry,
} from "../../demo/studentEntryLookup.js";
import { useDocumentTitle } from "../../hooks/useDocumentTitle.js";
import { useReducedMotion } from "../../hooks/useReducedMotion.js";

const MAX_FAILURES = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

function MiniRouteLine({ complete }) {
  const isReducedMotion = useReducedMotion();
  const [drawn, setDrawn] = useState(isReducedMotion);

  useEffect(() => {
    if (isReducedMotion) {
      setDrawn(true);
      return undefined;
    }
    setDrawn(false);
    const raf = requestAnimationFrame(() => {
      requestAnimationFrame(() => setDrawn(true));
    });
    return () => cancelAnimationFrame(raf);
  }, [isReducedMotion]);

  return (
    <div aria-hidden="true" className="relative w-full py-1">
      <div className="absolute left-[4.5%] right-[4.5%] top-[9px] h-[2px] overflow-hidden rounded-full bg-locked-bg">
        <div
          className={`h-full bg-signal transition-[width] duration-[800ms] ease-[var(--ease-out)] ${
            drawn || complete ? "w-full" : "w-0"
          }`}
        />
      </div>
      <ol className="relative grid grid-cols-10">
        {Array.from({ length: 10 }, (_, index) => (
          <li key={index} className="flex justify-center">
            <span
              className={`relative z-10 flex h-[20px] w-[20px] items-center justify-center rounded-full border-2 bg-surface ${
                complete
                  ? "border-done"
                  : index === 0
                    ? "border-signal"
                    : "border-bar-locked"
              }`}
            >
              {(complete || index === 0) && (
                <span
                  className={`h-2 w-2 rounded-full ${
                    complete ? "bg-bar-done" : "bg-signal"
                  }`}
                />
              )}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function StudentEntryPreviewPage() {
  useDocumentTitle("Find Your Admission Journey");
  const navigate = useNavigate();
  const isReducedMotion = useReducedMotion();
  const [capNumber, setCapNumber] = useState("");
  const [lastFour, setLastFour] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [alert, setAlert] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [shakeCount, setShakeCount] = useState(0);
  const [routeComplete, setRouteComplete] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(false);
  const [forcedOutcome, setForcedOutcome] = useState("normal");
  const [attemptsByCap, setAttemptsByCap] = useState({});
  const [lockedUntilByCap, setLockedUntilByCap] = useState({});
  function shakeForm() {
    if (!isReducedMotion) {
      setShakeCount((count) => count + 1);
    }
  }

  function focusField(fieldId) {
    requestAnimationFrame(() => {
      document.getElementById(fieldId)?.focus();
    });
  }

  function getLockedMessage() {
    return "Too many attempts. Please try again in 15 minutes or ask at the Reception desk.";
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setAlert("");
    setRouteComplete(false);

    const validation = validateStudentEntry(capNumber, lastFour);
    setFieldErrors(validation.errors);

    if (Object.keys(validation.errors).length > 0) {
      shakeForm();
      if (validation.errors.capNumber) {
        focusField("student-entry-cap");
      } else {
        focusField("student-entry-last-four");
      }
      return;
    }

    const normalizedCap = normalizeCapNumber(validation.normalizedCap);
    const now = Date.now();
    const existingLock = lockedUntilByCap[normalizedCap];
    if (existingLock && existingLock > now) {
      setAlert(getLockedMessage());
      shakeForm();
      return;
    }
    if (existingLock && existingLock <= now) {
      setLockedUntilByCap((current) => {
        const next = { ...current };
        delete next[normalizedCap];
        return next;
      });
      setAttemptsByCap((current) => {
        const next = { ...current };
        delete next[normalizedCap];
        return next;
      });
    }

    setSubmitting(true);
    const result = await lookupStudentEntry(
      validation.normalizedCap,
      validation.normalizedLastFour,
      { forcedOutcome, delayMs: 550 },
    );

    if (result.outcome === "network") {
      setSubmitting(false);
      setAlert(
        "Can't reach the server. Check your connection and try again.",
      );
      shakeForm();
      return;
    }

    if (result.outcome === "locked") {
      setLockedUntilByCap((current) => ({
        ...current,
        [normalizedCap]: now + LOCKOUT_MS,
      }));
      setAttemptsByCap((current) => ({
        ...current,
        [normalizedCap]: MAX_FAILURES,
      }));
      setSubmitting(false);
      setAlert(getLockedMessage());
      shakeForm();
      return;
    }

    if (!result.ok) {
      const nextAttempts =
        (attemptsByCap[normalizedCap] || 0) + 1;

      if (nextAttempts >= MAX_FAILURES) {
        setAttemptsByCap((current) => ({
          ...current,
          [normalizedCap]: MAX_FAILURES,
        }));
        setLockedUntilByCap((current) => ({
          ...current,
          [normalizedCap]: now + LOCKOUT_MS,
        }));
        setAlert(getLockedMessage());
      } else {
        setAttemptsByCap((current) => ({
          ...current,
          [normalizedCap]: nextAttempts,
        }));
        setAlert(
          "We couldn't match these details. Check your CAP number and the last 4 digits, or ask at the Reception desk.",
        );
      }
      setSubmitting(false);
      shakeForm();
      focusField("student-entry-cap");
      return;
    }

    setAttemptsByCap((current) => {
      const next = { ...current };
      delete next[normalizedCap];
      return next;
    });
    setRouteComplete(true);

    await new Promise((resolve) => setTimeout(resolve, 800));
    navigate(
      `/preview/student?scenario=${result.scenario}`,
      { replace: false },
    );
  }

  const locked =
    lockedUntilByCap[
      normalizeCapNumber(capNumber)
    ] > Date.now();

  return (
    <div className="min-h-screen bg-canvas-tinted flex flex-col text-ink">
      <SkipLink />
      <div className="border-b border-info/20 bg-info-bg px-4 py-2 text-center text-xs text-ink">
        <span className="inline-flex flex-wrap items-center justify-center gap-2">
          <MonoTag variant="info">DEMO DATA</MonoTag>
          <span>Not connected to the server.</span>
        </span>
      </div>

      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex min-h-[52px] max-w-[420px] items-center px-4">
          <div aria-label="K. K. Wagh College">
            <p className="text-sm font-semibold tracking-tight text-ink">
              K. K. Wagh College
            </p>
            <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-muted">
              Admission Processing System
            </p>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto w-full max-w-[420px] flex-1 px-4 py-5 sm:px-6 sm:py-7"
      >
        <div className="space-y-5">
          <MiniRouteLine complete={routeComplete} />

          <div>
            <h1 className="text-[24px] font-semibold leading-tight tracking-tight text-ink sm:text-[28px]">
              Find your way through admission.
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Enter your admission details to see your current route through
              the campus counters.
            </p>
          </div>

          {alert && (
            <div aria-live="polite">
              <Alert variant="error">
                {alert}
              </Alert>
            </div>
          )}

          <form
            noValidate
            onSubmit={handleSubmit}
            key={shakeCount > 0 ? `shake-${shakeCount}` : "idle"}
            className={`space-y-4 rounded-panel border border-border bg-surface p-5 shadow-card ${
              shakeCount > 0 && !isReducedMotion ? "animate-form-shake" : ""
            }`}
          >
            <TextField
              id="student-entry-cap"
              label="CAP Admission Number"
              hint="Letters and numbers only."
              error={fieldErrors.capNumber}
              value={capNumber}
              onChange={(event) => {
                setCapNumber(event.target.value);
                setAlert("");
                setFieldErrors((current) => ({
                  ...current,
                  capNumber: undefined,
                }));
              }}
              autoComplete="off"
              autoCapitalize="characters"
              inputClassName="uppercase"
              placeholder="Admission number"
              maxLength={20}
            />

            <TextField
              id="student-entry-last-four"
              label="Last 4 digits of your registered mobile number"
              error={fieldErrors.lastFour}
              value={lastFour}
              onChange={(event) => {
                setLastFour(event.target.value.replace(/\D/g, "").slice(0, 4));
                setAlert("");
                setFieldErrors((current) => ({
                  ...current,
                  lastFour: undefined,
                }));
              }}
              type="text"
              inputMode="numeric"
              maxLength={4}
              autoComplete="off"
              placeholder="0000"
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={submitting}
              disabled={locked}
            >
              {submitting
                ? "Checking..."
                : locked
                  ? "Try again later"
                  : "View my admission journey"}
            </Button>
          </form>

          <div className="space-y-3 text-center">
            <p className="text-sm leading-relaxed text-muted">
              Can't find your details? Ask at the Reception desk on the Ground
              Floor.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <MonoTag variant="neutral">SAMPLE</MonoTag>
              <a
                href="tel:+910000000000"
                className="inline-flex min-h-[44px] items-center text-sm font-medium text-brand hover:underline"
              >
                +91 00000 00000
              </a>
            </div>
            <p className="text-xs leading-relaxed text-muted">
              We use these details only to find your admission record.
            </p>
          </div>

          <section
            aria-label="Preview controls"
            className="rounded-panel border border-dashed border-border-strong bg-surface p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted">
                PREVIEW CONTROLS, not part of final app
              </p>
              <button
                type="button"
                aria-expanded={controlsOpen}
                onClick={() => setControlsOpen((open) => !open)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-control border border-border bg-surface-subtle px-3 text-xs font-medium text-ink"
              >
                <span>{controlsOpen ? "Hide" : "Show"}</span>
                {controlsOpen ? (
                  <ChevronUp size={15} aria-hidden="true" />
                ) : (
                  <ChevronDown size={15} aria-hidden="true" />
                )}
              </button>
            </div>

            {controlsOpen && (
              <div className="space-y-3 border-t border-border pt-3">
                <label
                  htmlFor="student-entry-outcome"
                  className="block text-xs font-medium text-ink"
                >
                  Force outcome
                </label>
                <select
                  id="student-entry-outcome"
                  value={forcedOutcome}
                  onChange={(event) => setForcedOutcome(event.target.value)}
                  className="min-h-[44px] w-full rounded-control border border-border-strong bg-surface px-3 text-sm text-ink"
                >
                  <option value="normal">Normal</option>
                  <option value="network">Network error</option>
                  <option value="locked">Locked</option>
                </select>

                <div className="space-y-2">
                  <p className="text-xs font-medium text-ink">Dummy test entries</p>
                  {getTestEntries().map((entry) => (
                    <button
                      key={entry.capNumber}
                      type="button"
                      onClick={() => {
                        setCapNumber(entry.capNumber);
                        setLastFour(entry.lastFour);
                        setFieldErrors({});
                        setAlert("");
                      }}
                      className="flex min-h-[44px] w-full items-center justify-between rounded-control border border-border bg-surface-subtle px-3 text-xs text-ink"
                    >
                      <span className="font-mono">{entry.capNumber}</span>
                      <span className="font-mono">{entry.lastFour}</span>
                    </button>
                  ))}
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  fullWidth
                  onClick={() => {
                    setAttemptsByCap({});
                    setLockedUntilByCap({});
                    setAlert("");
                    setFieldErrors({});
                    setForcedOutcome("normal");
                  }}
                >
                  <RotateCcw size={15} aria-hidden="true" />
                  <span>Reset preview</span>
                </Button>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
