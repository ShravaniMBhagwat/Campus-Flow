import { ShieldAlert } from "lucide-react";
import { Link, Navigate, useLocation } from "react-router";
import { useAuth } from "../../context/AuthContext.jsx";
import { BrandMark } from "../brand/BrandMark.jsx";
import { Button } from "../ui/Button.jsx";
import { IconTile } from "../ui/IconTile.jsx";
import { Spinner } from "../ui/Spinner.jsx";

// Frontend route guards improve UX only. All real authorization checks are
// enforced by the backend on every API request.
export function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas-tinted flex flex-col items-center justify-center gap-4 p-6">
        <BrandMark />
        <div className="flex items-center gap-2.5 text-sm text-muted">
          <Spinner size={18} label="Restoring session" />
          <span>Restoring your session...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <Navigate to="/login" replace state={{ from: location.pathname }} />
    );
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const homePath = user.role === "ADMIN" ? "/admin" : "/staff";
    return (
      <main
        id="main-content"
        className="min-h-screen bg-canvas-tinted flex items-center justify-center p-6"
      >
        <div className="w-full max-w-md rounded-panel border border-border bg-surface p-8 text-center shadow-card">
          <div className="mx-auto flex justify-center">
            <IconTile icon={ShieldAlert} tone="danger" />
          </div>
          <h1 className="mt-4 text-xl font-semibold text-ink">
            You don&apos;t have access to this page
          </h1>
          <p className="mt-2 text-sm text-muted">
            Your account is signed in as{" "}
            <span className="font-mono text-xs font-medium text-ink">
              {user.role}
            </span>{" "}
            and cannot view this workspace.
          </p>
          <div className="mt-6 flex justify-center">
            <Button as={Link} to={homePath} variant="primary">
              Go to my workspace
            </Button>
          </div>
        </div>
      </main>
    );
  }

  return children;
}
