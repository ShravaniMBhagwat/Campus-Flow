import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { BrandMark } from "../components/brand/BrandMark.jsx";
import { LoginRouteHero } from "../components/brand/LoginRouteHero.jsx";
import { SkipLink } from "../components/layout/SkipLink.jsx";
import { Alert } from "../components/ui/Alert.jsx";
import { Button } from "../components/ui/Button.jsx";
import { Spinner } from "../components/ui/Spinner.jsx";
import { TextField } from "../components/ui/TextField.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
  const [shakeCount, setShakeCount] = useState(0);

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
      setShakeCount((c) => c + 1);
      return;
    }

    setSubmitting(true);
    try {
      const signedInUser = await login(email.trim().toLowerCase(), password);
      const target = signedInUser.role === "ADMIN" ? "/admin" : "/staff";
      navigate(target, { replace: true });
    } catch (err) {
      setFormError(mapLoginError(err));
      setShakeCount((c) => c + 1);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-canvas-tinted md:grid md:grid-cols-12">
      <SkipLink />

      {/* Left dark-chrome wayfinding hero (desktop only; fits viewport with zero scroll) */}
      <aside className="hidden md:col-span-6 lg:col-span-6 md:flex md:h-screen md:sticky md:top-0 md:flex-col md:justify-between md:overflow-hidden border-r border-chrome-700 bg-chrome-950 bg-floorplan-dots px-7 py-6 lg:px-12 lg:py-8">
        <div>
          <Link
            to="/"
            className="focus-dark inline-flex min-h-[44px] items-center rounded-control"
          >
            <BrandMark tone="dark" compact />
          </Link>

          <h2 className="mt-5 text-2xl font-semibold tracking-tight text-on-chrome lg:text-[28px]">
            Admission, step by step.
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-on-chrome-muted">
            Follow every incoming student along the ten verification counters
            from Reception to Institute ID Card.
          </p>
        </div>

        <div className="flex flex-1 flex-col justify-center py-4">
          <LoginRouteHero />
        </div>

        <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-on-chrome-muted">
          CAMPUS CONCOURSE &middot; 10 VERIFICATION COUNTERS
        </p>
      </aside>

      {/* Right light-canvas sign-in panel */}
      <main
        id="main-content"
        className="md:col-span-6 lg:col-span-6 flex min-h-screen flex-col items-center justify-center px-4 py-8 sm:px-8"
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

          <div
            key={shakeCount > 0 ? `shake-${shakeCount}` : "idle"}
            className={`rounded-panel border border-border border-t-[3px] border-t-brand bg-surface p-6 sm:p-8 shadow-card ${
              shakeCount > 0 ? "animate-form-shake" : ""
            }`}
          >
            <h1
              style={{ "--i": 0 }}
              className="reveal stagger text-2xl font-semibold tracking-tight text-ink"
            >
              Sign in
            </h1>
            <p
              style={{ "--i": 1 }}
              className="reveal stagger mt-1.5 text-sm text-muted"
            >
              Staff and administrators only. Students do not need an account.
            </p>

            <div className="mt-4 space-y-3" aria-live="polite">
              {sessionMessage && !formError && (
                <Alert variant="info" className="reveal">
                  {sessionMessage}
                </Alert>
              )}
              {formError && (
                <Alert variant="error" className="reveal">
                  {formError}
                </Alert>
              )}
            </div>

            <form
              noValidate
              onSubmit={handleSubmit}
              className="mt-5 space-y-4"
            >
              <div style={{ "--i": 2 }} className="reveal stagger">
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
              </div>

              <div style={{ "--i": 3 }} className="reveal stagger">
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
              </div>

              <div style={{ "--i": 4 }} className="reveal stagger pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  loading={submitting}
                  className="w-full"
                >
                  Sign in
                </Button>
              </div>
            </form>
          </div>

          <p
            style={{ "--i": 5 }}
            className="reveal stagger mt-4 text-center text-sm text-muted"
          >
            Are you a student?{" "}
            <Link to="/" className="font-medium text-brand hover:underline">
              Enter your CAP number
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
