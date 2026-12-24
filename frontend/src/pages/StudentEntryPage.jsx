import { useEffect, useRef, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { BrandMark } from "../components/brand/BrandMark.jsx";
import { StudentLayout } from "../components/layout/StudentLayout.jsx";
import { Alert } from "../components/ui/Alert.jsx";
import { Button } from "../components/ui/Button.jsx";
import { RouteLine } from "../components/ui/RouteLine.jsx";
import { TextField } from "../components/ui/TextField.jsx";
import { ADMISSION_STAGES } from "../data/stages.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import {
  enterStudentRequest,
  getStoredStudentToken,
  setStoredStudentToken,
} from "../lib/api.js";

const CAP_PATTERN = /^[A-Z0-9]{6,20}$/;
const LAST4_PATTERN = /^\d{4}$/;

const ENTRY_ROUTE_STOPS = ADMISSION_STAGES.map((stage) => ({
  id: stage.id,
  code: stage.code,
  label: stage.name,
  status: stage.id === 1 ? "current" : "locked",
}));

function mapStudentEnterError(err) {
  if (err?.status === 429 && err?.code === "LOCKED") {
    const mins = Math.max(1, Number(err.minutesRemaining) || 15);
    const unit = mins === 1 ? "minute" : "minutes";
    return `Too many attempts. Please try again in ${mins} ${unit} or ask at the Reception desk.`;
  }
  if (err?.status === 429) {
    return (
      err.message ||
      "Too many failed attempts. Please wait a few minutes and try again."
    );
  }
  if (err?.status === 401) {
    return (
      err.message ||
      "We couldn't match these details. Check your CAP number and the last 4 digits, or ask at the Reception desk."
    );
  }
  if (err?.status === 0 || err?.code === "NETWORK_ERROR") {
    return "Can't reach the server. Check your connection and try again.";
  }
  return err?.message || "Unable to open your admission journey right now.";
}

export default function StudentEntryPage() {
  useDocumentTitle("Track Your Admission");
  const navigate = useNavigate();
  const location = useLocation();

  const existingStudentToken = getStoredStudentToken();
  const [capNumber, setCapNumber] = useState("");
  const [mobileLast4, setMobileLast4] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [lockedUntilMs, setLockedUntilMs] = useState(null);
  const [sessionNotice, setSessionNotice] = useState(() =>
    location.state?.fromUnauthorized
      ? "Your session has expired. Please enter your details again."
      : "",
  );

  const capInputRef = useRef(null);
  const mobileInputRef = useRef(null);
  const shakeTimerRef = useRef(null);

  useEffect(() => () => clearTimeout(shakeTimerRef.current), []);

  useEffect(() => {
    if (location.state?.fromUnauthorized) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  function triggerShake() {
    clearTimeout(shakeTimerRef.current);
    setShaking(false);
    requestAnimationFrame(() => {
      setShaking(true);
      shakeTimerRef.current = setTimeout(() => setShaking(false), 300);
    });
  }

  useEffect(() => {
    if (!lockedUntilMs) return undefined;
    const remaining = lockedUntilMs - Date.now();
    if (remaining <= 0) {
      setLockedUntilMs(null);
      return undefined;
    }

    const timer = setTimeout(() => {
      setLockedUntilMs(null);
    }, Math.min(remaining, 60 * 60 * 1000));
    return () => clearTimeout(timer);
  }, [lockedUntilMs]);

  if (existingStudentToken) {
    return <Navigate to="/journey" replace />;
  }

  const isLocked = Boolean(lockedUntilMs && lockedUntilMs > Date.now());

  function validateClient() {
    const errors = {};
    const normalizedCap = capNumber.trim().toUpperCase().replace(/\s+/g, "");
    const cleanLast4 = mobileLast4.trim();

    if (!CAP_PATTERN.test(normalizedCap)) {
      errors.capNumber =
        "Enter your 6 to 20 character CAP Admission Number (letters and numbers only).";
    }

    if (!LAST4_PATTERN.test(cleanLast4)) {
      errors.mobileLast4 =
        "Enter the last 4 digits of your registered mobile number.";
    }

    setFieldErrors(errors);

    if (errors.capNumber) {
      capInputRef.current?.focus();
      return null;
    }
    if (errors.mobileLast4) {
      mobileInputRef.current?.focus();
      return null;
    }

    return { normalizedCap, cleanLast4 };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isLocked || submitting) return;

    setFormError("");
    setSessionNotice("");

    const valid = validateClient();
    if (!valid) {
      triggerShake();
      return;
    }

    setSubmitting(true);
    try {
      const data = await enterStudentRequest(
        valid.normalizedCap,
        valid.cleanLast4,
      );
      setStoredStudentToken(data.token);
      navigate("/journey", { replace: true });
    } catch (err) {
      if (err?.status === 429 && err?.code === "LOCKED") {
        const mins = Math.max(1, Number(err.minutesRemaining) || 15);
        setLockedUntilMs(Date.now() + mins * 60 * 1000);
      }
      setFormError(mapStudentEnterError(err));
      triggerShake();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <StudentLayout containerClass="max-w-[420px]" hideBrand>
      <div className="space-y-5">
        <div
          className={`rounded-panel border border-border border-t-[3px] border-t-brand bg-surface p-5 sm:p-6 shadow-card space-y-5 ${
            shaking ? "animate-form-shake" : ""
          }`}
        >
          <div className="space-y-3">
            <BrandMark compact tagline="K. K. Wagh College" />

            <RouteLine
              stops={ENTRY_ROUTE_STOPS}
              orientation="horizontal"
              compact
              animateDraw
              drawDurationMs={450}
              ariaLabel="Ten campus admission steps"
            />
          </div>

          <div className="space-y-1.5 border-t border-border pt-4">
            <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">
              Find your way through admission.
            </h1>
            <p className="text-sm text-muted">
              Enter your CAP number and mobile ending to see your active counter
              and directions.
            </p>
          </div>

          {sessionNotice && !formError && (
            <Alert variant="info" onDismiss={() => setSessionNotice("")}>
              {sessionNotice}
            </Alert>
          )}

          {formError && <Alert variant="error">{formError}</Alert>}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <TextField
              label="CAP Admission Number"
              inputRef={capInputRef}
              value={capNumber}
              onChange={(e) => {
                setCapNumber(e.target.value);
                if (fieldErrors.capNumber) {
                  setFieldErrors((prev) => ({ ...prev, capNumber: undefined }));
                }
              }}
              error={fieldErrors.capNumber}
              hint="6 to 20 letters or numbers."
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              disabled={submitting}
            />

            <TextField
              label="Last 4 digits of your registered mobile number"
              inputRef={mobileInputRef}
              value={mobileLast4}
              onChange={(e) => {
                setMobileLast4(e.target.value);
                if (fieldErrors.mobileLast4) {
                  setFieldErrors((prev) => ({
                    ...prev,
                    mobileLast4: undefined,
                  }));
                }
              }}
              error={fieldErrors.mobileLast4}
              inputMode="numeric"
              maxLength={4}
              autoComplete="off"
              inputClassName="font-mono text-base tracking-widest"
              disabled={submitting}
            />

            <Button
              type="submit"
              size="lg"
              fullWidth
              loading={submitting}
              disabled={isLocked}
            >
              View my admission journey
            </Button>
          </form>

          <div className="border-t border-border pt-4 space-y-1.5 text-xs text-muted">
            <p>
              Can&apos;t find your details? Ask at the Reception desk on the
              Ground Floor.
            </p>
            <p>We use these details only to find your admission record.</p>
          </div>
        </div>
      </div>
    </StudentLayout>
  );
}
