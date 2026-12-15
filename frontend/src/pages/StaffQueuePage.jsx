import { ListChecks, RefreshCw } from "lucide-react";
import { Button } from "../components/ui/Button.jsx";
import { DataTable } from "../components/ui/DataTable.jsx";
import { FilterBar } from "../components/ui/FilterBar.jsx";
import { FloorBadge } from "../components/ui/FloorBadge.jsx";
import { MonoTag } from "../components/ui/MonoTag.jsx";
import { PageHeader } from "../components/ui/PageHeader.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";

const QUEUE_COLUMNS = [
  { key: "trackingId", label: "Tracking ID", sortable: true, mono: true },
  { key: "student", label: "Student", sortable: true },
  { key: "department", label: "Department", sortable: true },
  { key: "waitingSince", label: "Waiting since", sortable: true, mono: true },
  { key: "status", label: "Status", sortable: true },
  { key: "action", label: "Action", align: "right" },
];

export default function StaffQueuePage() {
  useDocumentTitle("Queue");
  const { user } = useAuth();
  const stageIds = user?.stageIds || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Queue"
        description="Students waiting for verification at your assigned admission stage."
        badge={<MonoTag variant="info">COUNTER DESK</MonoTag>}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {stageIds.length > 0 ? (
              stageIds.map((stageId) => (
                <FloorBadge
                  key={stageId}
                  floor={`S${String(stageId).padStart(2, "0")}`}
                  label={`Assigned Stage ${stageId}`}
                />
              ))
            ) : (
              <MonoTag variant="neutral">No stages assigned</MonoTag>
            )}
          </div>
        }
      />

      <FilterBar
        disabled
        searchLabel="Search by Tracking ID"
        searchPlaceholder="Search by Tracking ID (enabled once student journeys start)..."
        selects={[
          {
            id: "queue-department",
            label: "Filter by department",
            value: "all",
            options: [{ value: "all", label: "All Departments" }],
          },
          {
            id: "queue-status",
            label: "Filter by status",
            value: "all",
            options: [{ value: "all", label: "All Statuses" }],
          },
        ]}
        actions={
          <Button variant="secondary" size="sm" disabled>
            <RefreshCw size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>Refresh</span>
          </Button>
        }
      />

      <DataTable
        caption="Counter verification queue"
        columns={QUEUE_COLUMNS}
        rows={[]}
        emptyIcon={ListChecks}
        emptyTitle="No students are waiting at your stage yet."
        emptyDescription="Students appear here automatically once they enter their CAP number at Reception and reach your assigned verification stage."
      />
    </div>
  );
}
