import { ArrowRight } from "lucide-react";
import { Link } from "react-router";
import { StudentLayout } from "../components/layout/StudentLayout.jsx";
import { Button } from "../components/ui/Button.jsx";
import { FloorBadge } from "../components/ui/FloorBadge.jsx";
import { MonoTag } from "../components/ui/MonoTag.jsx";
import { StatusBadge } from "../components/ui/StatusBadge.jsx";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";

export default function StudentEntryPage() {
  useDocumentTitle("Student Entry");

  return (
    <StudentLayout>
      <div className="rounded-panel border border-border bg-surface p-6 sm:p-10 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge variant="done" label="Portal available" />
          <FloorBadge floor="10" label="Admission stages" />
          <MonoTag variant="info">STUDENT PORTAL</MonoTag>
        </div>

        <h1 className="mt-5 text-2xl font-semibold tracking-tight text-ink">
          Track your admission application
        </h1>
        <p className="mt-2 max-w-xl text-base text-muted">
          Sign in with your Application ID to view document verification,
          admission progress and pending actions.
        </p>

        <div className="mt-6 border-t border-border pt-6 flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-muted">
            Admission staff and coordinators can sign in now.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button as={Link} to="/student/login" variant="primary">
              <span>Student Sign In</span>
              <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
            </Button>
            <Button as={Link} to="/login" variant="secondary">
              <span>Staff &amp; Admin Sign In</span>
            </Button>
          </div>
        </div>
      </div>
    </StudentLayout>
  );
}
