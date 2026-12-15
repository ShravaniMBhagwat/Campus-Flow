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
          <StatusBadge variant="current" label="In preparation" />
          <FloorBadge floor="10" label="Admission stages" />
          <MonoTag variant="info">CAP LOOKUP NEXT</MonoTag>
        </div>

        <h1 className="mt-5 text-2xl font-semibold tracking-tight text-ink">
          Student entry is coming next
        </h1>
        <p className="mt-2 max-w-xl text-base text-muted">
          Soon you will enter your CAP number here to start your admission
          journey, see your current counter and floor, and follow each step
          from Reception to your Institute ID Card.
        </p>

        <div className="mt-6 border-t border-border pt-6 flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-muted">
            Admission staff and coordinators can sign in now.
          </p>
          <Button as={Link} to="/login" variant="primary">
            <span>Staff &amp; Admin Sign In</span>
            <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
          </Button>
        </div>
      </div>
    </StudentLayout>
  );
}
