import { ClipboardCheck, FolderCheck, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { BrandMark } from "../../components/brand/BrandMark.jsx";
import { SkipLink } from "../../components/layout/SkipLink.jsx";
import { Alert } from "../../components/ui/Alert.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { TextField } from "../../components/ui/TextField.jsx";
import { useDocumentTitle } from "../../hooks/useDocumentTitle.js";

const APPLICATION_ID_PATTERN = /^CF-\d{4}-\d{4}$/;
const DEMO_APPLICATION_ID = "CF-2026-0004";
const DEMO_PASSWORD = "123456789";

export default function StudentLoginPage() {
  useDocumentTitle("Student Sign In");
  const navigate = useNavigate();
  const [applicationId, setApplicationId] = useState(() => {
    try {
      return localStorage.getItem("cf_student_remembered_id") || "";
    } catch {
      return "";
    }
  });
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(() => {
    try {
      return Boolean(localStorage.getItem("cf_student_remembered_id"));
    } catch {
      return false;
    }
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function validate() {
    const errors = {};
    const normalizedId = applicationId.trim().toUpperCase();

    if (!normalizedId) {
      errors.applicationId = "Enter your Application ID.";
    } else if (!APPLICATION_ID_PATTERN.test(normalizedId)) {
      errors.applicationId = "Use the format CF-2026-0004.";
    }

    if (!password) {
      errors.password = "Enter your password.";
    } else if (password.length < 6) {
      errors.password = "Password must be at least 6 characters.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError("");

    if (!validate()) return;

    setSubmitting(true);
    await new Promise((resolve) => setTimeout(resolve, 350));

    if (
      applicationId.trim().toUpperCase() !== DEMO_APPLICATION_ID ||
      password !== DEMO_PASSWORD
    ) {
      setFormError(
        "The Application ID or password is incorrect. Please try again.",
      );
      setSubmitting(false);
      return;
    }

    if (rememberMe) {
      try {
        localStorage.setItem("cf_student_remembered_id", DEMO_APPLICATION_ID);
      } catch {
        // Storage may be unavailable in restricted browser contexts.
      }
    } else {
      try {
        localStorage.removeItem("cf_student_remembered_id");
      } catch {
        // Storage may be unavailable in restricted browser contexts.
      }
    }

    navigate("/student/dashboard", { replace: true });
  }

  return (
    <div className="min-h-screen bg-canvas-tinted text-ink md:grid md:grid-cols-12">
      <SkipLink />
      <aside className="hidden md:col-span-5 md:flex md:h-screen md:sticky md:top-0 md:flex-col border-r border-chrome-700 bg-chrome-950 bg-floorplan-dots px-7 py-6 lg:col-span-5 lg:px-12 lg:py-8">
        <Link
          to="/"
          aria-label="K. K. Wagh College student portal"
          className="focus-dark inline-flex min-h-[44px] items-center rounded-control"
        >
          <BrandMark tone="dark" compact />
        </Link>

        <div className="flex flex-1 flex-col justify-center py-8">
          <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-signal">
            K. K. Wagh College
          </p>
          <h2 className="mt-3 max-w-md text-[28px] font-semibold leading-tight tracking-tight text-on-chrome">
            Your admission journey, clearly tracked.
          </h2>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-on-chrome-muted">
            Review application progress, document status and the next action
            required for admission.
          </p>

          <div className="mt-8 grid max-w-md grid-cols-3 gap-3">
            {[
              [FolderCheck, "Documents"],
              [ClipboardCheck, "Progress"],
              [ShieldCheck, "Verification"],
            ].map(([Icon, label]) => (
              <div
                key={label}
                className="rounded-control border border-chrome-700 bg-chrome-900/90 px-3 py-4"
              >
                <Icon
                  size={20}
                  strokeWidth={1.75}
                  className="text-signal"
                  aria-hidden="true"
                />
                <p className="mt-3 text-xs font-medium text-on-chrome">{label}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-on-chrome-muted">
          Admission Processing System
        </p>
      </aside>

      <main
        id="main-content"
        className="md:col-span-7 lg:col-span-7 flex min-h-screen flex-col items-center justify-center px-4 py-8 sm:px-8"
      >
        <div className="w-full max-w-md">
          <div className="mb-6 flex items-center justify-between gap-3 md:hidden">
            <Link
              to="/"
              aria-label="K. K. Wagh College student portal"
              className="inline-flex min-h-[44px] items-center rounded-control"
            >
              <BrandMark compact />
            </Link>
            <Link
              to="/login"
              className="inline-flex min-h-[44px] items-center rounded-control border border-border-strong bg-surface px-3 text-xs font-medium text-ink hover:bg-surface-subtle"
            >
              Staff &amp; Admin
            </Link>
          </div>

          <div
            className="rounded-panel border border-border border-t-[3px] border-t-brand bg-surface p-6 shadow-card sm:p-8"
          >
            <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-brand">
              K. K. Wagh College
            </p>
            <h1
              id="student-login-title"
              className="mt-2 text-2xl font-semibold tracking-tight text-ink"
            >
              Student sign in
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Enter your Application ID and password to open your admission
              dashboard.
            </p>

            {formError && (
              <div className="mt-5" aria-live="polite">
                <Alert variant="error">{formError}</Alert>
              </div>
            )}

            <form noValidate onSubmit={handleSubmit} className="mt-6 space-y-4">
              <TextField
                label="Application ID"
                name="applicationId"
                autoComplete="username"
                placeholder="CF-2026-0004"
                value={applicationId}
                onChange={(event) => {
                  setApplicationId(event.target.value);
                  setFormError("");
                  if (fieldErrors.applicationId) {
                    setFieldErrors((previous) => ({
                      ...previous,
                      applicationId: undefined,
                    }));
                  }
                }}
                error={fieldErrors.applicationId}
                hint="Use the Application ID shown in your admission acknowledgement."
              />

              <TextField
                label="Password"
                name="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setFormError("");
                  if (fieldErrors.password) {
                    setFieldErrors((previous) => ({
                      ...previous,
                      password: undefined,
                    }));
                  }
                }}
                error={fieldErrors.password}
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex min-h-[44px] items-center gap-2 text-sm text-ink">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(event) => setRememberMe(event.target.checked)}
                    className="h-4 w-4 rounded border-border-strong accent-brand"
                  />
                  Remember Application ID
                </label>
                <a
                  href="mailto:admissions@kkwagh.edu.in?subject=Student%20portal%20password%20help"
                  className="inline-flex min-h-[44px] items-center text-sm font-medium text-brand hover:underline"
                >
                  Forgot password?
                </a>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={submitting}
                className="w-full"
              >
                Sign in
              </Button>
            </form>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-muted">
            <span>Admission Help Desk: +91 00000 00000</span>
            <Link
              to="/login"
              className="hidden min-h-[44px] items-center font-medium text-brand hover:underline md:inline-flex"
            >
              Staff &amp; Admin Sign In
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
