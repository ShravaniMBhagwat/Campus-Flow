import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { BrandMark } from "../components/brand/BrandMark.jsx";
import { SkipLink } from "../components/layout/SkipLink.jsx";
import { Alert } from "../components/ui/Alert.jsx";
import { Button } from "../components/ui/Button.jsx";
import { RouteLine } from "../components/ui/RouteLine.jsx";
import { Spinner } from "../components/ui/Spinner.jsx";
import { TextField } from "../components/ui/TextField.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { ADMISSION_STAGES } from "../data/stages.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const LOGIN_ROUTE_STOPS = ADMISSION_STAGES.map((stage, idx) => ({
  id: stage.id,
  code: stage.code,
  label: stage.upper,
  status: idx < 2 ? "done" : idx === 2 ? "current" : "locked",
}));

function mapLoginError(err) {
  if (err?.status === 401) {
    return "Invalid email or password";
  }
  if (err?.status === 429) {
    return "Too many failed attempts. Please wait a few minutes and try again.";
  }
  if (err?.status === 0 || err?.code === "NETWORK_ERROR") {
    return "Can't reach the server. Check your connection and try again.";
  }
  return err?.message || "Unable to sign in right now. Please try again.";
}

export default function LoginPage() {
  useDocumentTitle("Sign In");
  const navigate = useNavigate();
  const { user, loading, sessionMessage, login, clearSessionMessage } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas-tinted flex flex-col items-center justify-center gap-4 p-6">
        <BrandMark />
        <div className="flex items-center gap-2.5 text-sm text-muted">
          <Spinner size={18} label="Checking session" />
          <span>Checking your session...</span>
        </div>
      </div>
    );
  }

  if (user) {
    return (
      <Navigate
        to={user.role === "ADMIN" ? "/admin" : "/staff"}
        replace
      />
    );
  }

  function validateClient() {
    const errors = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      errors.email = "Enter your email address.";
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      errors.email = "Enter a valid email address.";
    }

    if (!password) {
      errors.password = "Enter your password.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError("");
    clearSessionMessage();

    if (!validateClient()) {
      return;
    }

    setSubmitting(true);
    try {
      const signedInUser = await login(email.trim().toLowerCase(), password);
      const target = signedInUser.role === "ADMIN" ? "/admin" : "/staff";
      navigate(target, { replace: true });
    } catch (err) {
      setFormError(mapLoginError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-canvas-tinted md:grid md:grid-cols-12">
      <SkipLink />

      {/* Left dark-chrome wayfinding signage panel */}
      <aside className="hidden md:col-span-6 lg:col-span-5 md:flex md:flex-col md:justify-between border-r border-chrome-700 bg-chrome-950 bg-floorplan-dots px-8 py-9 lg:px-12">
        <div>
          <Link
            to="/"
            className="focus-dark inline-flex min-h-[44px] items-center rounded-control"
          >
            <BrandMark tone="dark" />
          </Link>

          <h2 className="mt-8 text-2xl font-semibold tracking-tight text-on-chrome lg:text-[28px]">
            Admission, step by step.
          </h2>
          <p className="mt-2 max-w-sm text-sm text-on-chrome-muted">
            Coordinate verification counters and guide every incoming student
            from Reception to their issued Institute ID Card.
          </p>

          <div className="mt-7 rounded-panel border border-chrome-700 bg-chrome-900/90 p-5">
            <RouteLine
              stops={LOGIN_ROUTE_STOPS}
              orientation="vertical"
              theme="dark"
              stagger
              ariaLabel="Ten-stage admission route"
            />
          </div>
        </div>

        <p className="mt-6 font-mono text-[11px] font-medium uppercase tracking-wider text-on-chrome-muted">
          CAMPUS CONCOURSE &middot; 10 VERIFICATION COUNTERS
        </p>
      </aside>

      {/* Right light-canvas sign-in panel */}
      <main
        id="main-content"
        className="md:col-span-6 lg:col-span-7 flex min-h-screen flex-col items-center justify-center px-4 py-8 sm:px-8 animate-page-enter"
      >
        <div className="w-full max-w-md">
          <div className="mb-6 md:hidden">
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center rounded-control"
            >
              <BrandMark compact />
            </Link>
          </div>

          <div className="rounded-panel border border-border bg-surface p-6 sm:p-8 shadow-card">
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              Sign in
            </h1>
            <p className="mt-1.5 text-sm text-muted">
              Staff and administrators only. Students do not need an account.
            </p>

            <div className="mt-5 space-y-3" aria-live="polite">
              {sessionMessage && !formError && (
                <Alert variant="info">{sessionMessage}</Alert>
              )}
              {formError && <Alert variant="error">{formError}</Alert>}
            </div>

            <form
              noValidate
              onSubmit={handleSubmit}
              className="mt-5 space-y-4"
            >
              <TextField
                label="Email"
                type="email"
                name="email"
                autoComplete="email"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: undefined }));
                  }
                }}
                error={fieldErrors.email}
              />

              <TextField
                label="Password"
                type="password"
                name="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      password: undefined,
                    }));
                  }
                }}
                error={fieldErrors.password}
              />

              <div className="pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  loading={submitting}
                  className="w-full"
                >
                  {submitting ? "Signing in..." : "Sign in"}
                </Button>
              </div>
            </form>
          </div>

          <p className="mt-4 text-center text-sm text-muted">
            Looking for student tracking?{" "}
            <Link
              to="/"
              className="font-medium text-brand hover:underline"
            >
              Go to student entry
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
