import {
  ClipboardList,
  LayoutDashboard,
  SlidersHorizontal,
  UserCheck,
  Users,
} from "lucide-react";
import { AdminOverviewView } from "../../components/admin/AdminOverviewView.jsx";
import { AdminLayout } from "../../components/layout/AdminLayout.jsx";
import { MonoTag } from "../../components/ui/MonoTag.jsx";
import { useToast } from "../../components/ui/Toast.jsx";
import { useDemoAdminOverview } from "../../demo/useDemoAdminOverview.js";
import { useDocumentTitle } from "../../hooks/useDocumentTitle.js";

const PREVIEW_ADMIN_SECTIONS = [
  {
    label: "MONITORING",
    items: [
      {
        label: "Overview",
        to: "/preview/admin",
        end: true,
        icon: LayoutDashboard,
      },
      {
        label: "Students",
        to: "/preview/admin#students",
        icon: Users,
        tag: "SOON",
      },
      {
        label: "Activity",
        to: "/preview/admin#activity",
        icon: ClipboardList,
        tag: "SOON",
      },
    ],
  },
  {
    label: "MANAGEMENT",
    items: [
      {
        label: "Staff",
        to: "/preview/admin#staff",
        icon: UserCheck,
        tag: "SOON",
      },
      {
        label: "Settings",
        to: "/preview/admin#settings",
        icon: SlidersHorizontal,
        tag: "SOON",
      },
    ],
  },
];

export default function AdminOverviewPreviewPage() {
  useDocumentTitle("Admin Overview Preview");
  const { showToast } = useToast();
  const data = useDemoAdminOverview();

  return (
    <AdminLayout
      sectionsOverride={PREVIEW_ADMIN_SECTIONS}
      previewUser={{
        name: "Admission Coordinator",
        role: "ADMIN",
      }}
      topBanner={
        <div className="border-b border-info/20 bg-info-bg px-4 py-2 text-center text-xs text-ink">
          <span className="inline-flex flex-wrap items-center justify-center gap-2">
            <MonoTag variant="info">DEMO DATA</MonoTag>
            <span>Not connected to the server.</span>
          </span>
        </div>
      }
    >
      <AdminOverviewView
        kpis={data.kpis}
        busiestStage={data.busiestStage}
        pipelineStages={data.pipelineStages}
        departmentRows={data.departmentRows}
        totalsRow={data.totalsRow}
        staffCompletions={data.staffCompletions}
        recentActivity={data.recentActivity}
        headerDescription="Live throughput across all 10 admission counters, derived from the demo admission roster."
        headerBadge={<MonoTag variant="info">DEMO TELEMETRY</MonoTag>}
        registeredCaption="120 students per department (10 branches)"
        onResetDemo={() => {
          data.resetDemo();
          showToast({
            variant: "info",
            title: "Demo reset",
            message: "Restored initial 1,200 seeded student records.",
          });
        }}
      />
    </AdminLayout>
  );
}
