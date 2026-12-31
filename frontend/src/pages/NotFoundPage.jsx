import { Link } from "react-router";
import { StudentLayout } from "../components/layout/StudentLayout.jsx";
import { Button } from "../components/ui/Button.jsx";
import { MonoTag } from "../components/ui/MonoTag.jsx";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";

export default function NotFoundPage() {
  useDocumentTitle("Page Not Found");

  return (
    <StudentLayout>
      <div className="rounded-panel border border-border bg-surface p-8 text-center shadow-card">
        <div className="flex justify-center">
          <MonoTag variant="neutral">404 &middot; ROUTE NOT FOUND</MonoTag>
        </div>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-ink">
          This page doesn&apos;t exist
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">
          Check the web address or return to the main KKW Admission Portal entry screen.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button as={Link} to="/" variant="primary">
            Student entry
          </Button>
          <Button as={Link} to="/login" variant="secondary">
            Staff sign in
          </Button>
        </div>
      </div>
    </StudentLayout>
  );
}
