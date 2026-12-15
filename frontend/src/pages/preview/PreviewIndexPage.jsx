import { ArrowRight, Compass, LayoutDashboard, ListChecks, Palette, ScanLine } from "lucide-react";
import { Link } from "react-router";
import { StudentLayout } from "../../components/layout/StudentLayout.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { IconTile } from "../../components/ui/IconTile.jsx";
import { MonoTag } from "../../components/ui/MonoTag.jsx";
import { PageHeader } from "../../components/ui/PageHeader.jsx";
import { DEMO_STUDENTS, getDemoSummary } from "../../demo/demoData.js";
import { useDocumentTitle } from "../../hooks/useDocumentTitle.js";

const PREVIEW_SCENARIOS = [
  { key: "step1", label: "Just started (Step 1)" },
  { key: "step4", label: "In progress (Step 4)" },
  { key: "step10", label: "Final step (Step 10)" },
  { key: "completed", label: "Completed" },
];

export default function PreviewIndexPage() {
  useDocumentTitle("Dev Previews");
  const summary = getDemoSummary();

  return (
    <StudentLayout
      compactBrand
      brandTo="/preview"
      topBanner={
        <div className="border-b border-info/20 bg-info-bg px-4 py-2 text-center text-xs text-ink">
          <span className="inline-flex flex-wrap items-center justify-center gap-2">
            <MonoTag variant="info">DEMO DATA</MonoTag>
            <span>Dev preview directory. Not connected to the server.</span>
          </span>
        </div>
      }
      headerRight={
        <Link
          to="/login"
          className="inline-flex min-h-[44px] items-center rounded-control border border-border-strong bg-surface px-3.5 text-sm font-medium text-ink hover:bg-surface-subtle transition-colors duration-150"
        >
          Back to Sign In
        </Link>
      }
    >
      <div className="space-y-6">
        <PageHeader
          title="Development Previews"
          description="Dev-only frontend screens backed by the deterministic demo dataset."
          badge={<MonoTag variant="info">DEV ONLY</MonoTag>}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <section className="rounded-panel border border-border bg-surface p-5 shadow-card flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <IconTile icon={ScanLine} tone="brand" />
                <MonoTag variant="info">QR ENTRY</MonoTag>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-ink">
                  Student Entry
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Mobile-first CAP and mobile-last-four lookup preview for
                  students arriving at Reception.
                </p>
              </div>
            </div>

            <Button as={Link} to="/preview/student-entry" fullWidth>
              <span>Open Student Entry</span>
              <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
            </Button>
          </section>

          <section className="rounded-panel border border-border bg-surface p-5 shadow-card flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <IconTile icon={ListChecks} tone="current" />
                <MonoTag variant="info">STAFF DESK</MonoTag>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-ink">
                  Staff Counter Queue
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Filterable counter queue with split-pane student details,
                  category edits (Steps 1 &amp; 3), completions, and audited
                  corrections.
                </p>
              </div>
            </div>

            <Button as={Link} to="/preview/staff" fullWidth>
              <span>Open Staff Queue</span>
              <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
            </Button>
          </section>

          <section className="rounded-panel border border-border bg-surface p-5 shadow-card flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <IconTile icon={LayoutDashboard} tone="done" />
                <MonoTag variant="info">ADMIN TELEMETRY</MonoTag>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-ink">
                  Populated Admin Overview
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Live KPIs, 10-stage pipeline with CSS bar distribution,
                  department completion table, staff metrics, and activity feed.
                </p>
              </div>
            </div>

            <Button as={Link} to="/preview/admin" fullWidth>
              <span>Open Admin Overview</span>
              <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
            </Button>
          </section>

          <section className="rounded-panel border border-border bg-surface p-5 shadow-card flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <IconTile icon={Compass} tone="brand" />
                <MonoTag variant="info">MOBILE-FIRST</MonoTag>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-ink">
                  Student Admission Journey
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Interactive 10-step student tracking screen with step
                  simulation, checklist preview, and skeleton/error states.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {PREVIEW_SCENARIOS.map((item) => (
                  <Link
                    key={item.key}
                    to={`/preview/student?scenario=${item.key}`}
                    className="inline-flex min-h-[36px] items-center rounded-tag border border-border bg-surface-subtle px-2.5 py-1 text-xs font-medium text-ink hover:border-brand hover:text-brand transition-colors duration-150"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>

            <Button as={Link} to="/preview/student" fullWidth>
              <span>Open Student Journey</span>
              <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
            </Button>
          </section>

          <section className="rounded-panel border border-border bg-surface p-5 shadow-card flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <IconTile icon={ListChecks} tone="current" />
                <MonoTag variant="info">STAFF DESK</MonoTag>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-ink">
                  Staff Counter Queue
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Filterable counter queue with split-pane student details,
                  category edits (Steps 1 &amp; 3), completions, and audited
                  corrections.
                </p>
              </div>
            </div>

            <Button as={Link} to="/preview/staff" fullWidth>
              <span>Open Staff Queue</span>
              <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
            </Button>
          </section>

          <section className="rounded-panel border border-border bg-surface p-5 shadow-card flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <IconTile icon={LayoutDashboard} tone="done" />
                <MonoTag variant="info">ADMIN TELEMETRY</MonoTag>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-ink">
                  Populated Admin Overview
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Live KPIs, 10-stage pipeline with CSS bar distribution,
                  department completion table, staff metrics, and activity feed.
                </p>
              </div>
            </div>

            <Button as={Link} to="/preview/admin" fullWidth>
              <span>Open Admin Overview</span>
              <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
            </Button>
          </section>

          <section className="rounded-panel border border-border bg-surface p-5 shadow-card flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <IconTile icon={Palette} tone="neutral" />
                <MonoTag variant="neutral">SYSTEM</MonoTag>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-ink">
                  Wayfinding Design System
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Colour tokens, typography scale, motion system demos, and UI
                  components in every state.
                </p>
              </div>
              <p className="rounded-control border border-border bg-surface-subtle px-3 py-2 font-mono text-xs tabular-nums text-muted">
                Dataset: {DEMO_STUDENTS.length} sample students ·{" "}
                {summary.startedCount} started ({summary.completedCount}{" "}
                completed)
              </p>
            </div>

            <Button as={Link} to="/design-system" variant="secondary" fullWidth>
              <span>Open Design Sheet</span>
              <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
            </Button>
          </section>
        </div>
      </div>
    </StudentLayout>
  );
}
