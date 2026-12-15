import {
  CheckCircle2,
  ClipboardList,
  Clock,
  Users,
} from "lucide-react";
import { KpiTile } from "../../components/ui/KpiTile.jsx";
import { MonoTag } from "../../components/ui/MonoTag.jsx";
import { PageHeader } from "../../components/ui/PageHeader.jsx";
import { RouteLine } from "../../components/ui/RouteLine.jsx";
import { SectionTitle } from "../../components/ui/SectionTitle.jsx";
import { ADMISSION_STAGES } from "../../data/stages.js";
import { useDocumentTitle } from "../../hooks/useDocumentTitle.js";

const PIPELINE_STOPS = ADMISSION_STAGES.map((stage) => ({
  id: stage.id,
  code: stage.code,
  label: stage.name,
  status: "locked",
  count: "—",
}));

export default function AdminOverviewPage() {
  useDocumentTitle("Overview");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admission Overview"
        description="Live admission throughput and stage progress across all campus counters."
        badge={<MonoTag variant="neutral">NO JOURNEYS YET</MonoTag>}
      />

      <section aria-label="Admission summary metrics">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiTile
            label="Students registered"
            noData
            icon={Users}
            accent="brand"
            caption="Counts populate once student lookup starts"
          />
          <KpiTile
            label="Journeys in progress"
            noData
            icon={Clock}
            accent="current"
            caption="Active students moving between counters"
          />
          <KpiTile
            label="Admissions completed"
            noData
            icon={CheckCircle2}
            accent="done"
            caption="Completed all 10 admission stages"
          />
          <KpiTile
            label="Corrections logged"
            noData
            icon={ClipboardList}
            accent="locked"
            caption="Stage resets and category updates"
          />
        </div>
      </section>

      <section
        aria-label="Admission pipeline"
        className="rounded-panel border border-border bg-surface p-5 sm:p-6 shadow-card space-y-5"
      >
        <SectionTitle
          title="Admission pipeline"
          description="Ten-stage campus progression from Reception to Institute ID Card."
          actions={<MonoTag variant="neutral">Awaiting activity</MonoTag>}
        />

        <RouteLine
          stops={PIPELINE_STOPS}
          orientation="horizontal"
          theme="light"
          ariaLabel="Ten-stage admission pipeline"
        />

        <p className="border-t border-border pt-3 text-xs text-muted">
          Per-stage student counts will appear below each stop once students
          start their admission journeys.
        </p>
      </section>
    </div>
  );
}
