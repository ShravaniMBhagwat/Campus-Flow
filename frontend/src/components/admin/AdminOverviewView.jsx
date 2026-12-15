import {
  Activity,
  CheckCircle2,
  ClipboardList,
  Clock,
  Flame,
  RotateCcw,
  UserCheck,
  Users,
} from "lucide-react";
import { Button } from "../ui/Button.jsx";
import { DataTable } from "../ui/DataTable.jsx";
import { KpiTile } from "../ui/KpiTile.jsx";
import { MonoTag } from "../ui/MonoTag.jsx";
import { PageHeader } from "../ui/PageHeader.jsx";
import { ProgressBar } from "../ui/ProgressBar.jsx";
import { RouteLine } from "../ui/RouteLine.jsx";
import { SectionTitle } from "../ui/SectionTitle.jsx";

const STAGE_SHORT_LABELS = {
  1: "Reception",
  2: "Seat / FC",
  3: "Original Docs",
  4: "Scholarship",
  5: "ERP Reg.",
  6: "Photo & Sign",
  7: "Fees Payment",
  8: "DTE Confirm",
  9: "ABC ID",
  10: "ID Card",
};

function activityVariant(action) {
  if (action === "STAGE_RESET") return "danger";
  if (action === "CATEGORY_CHANGED") return "info";
  return "live";
}

function activityBadgeText(entry) {
  if (entry.action === "STAGE_RESET") {
    return `${entry.previousStatus} → ${entry.newStatus}`;
  }
  if (entry.action === "CATEGORY_CHANGED") return "CATEGORY";
  return "COMPLETED";
}

function formatActivitySummary(entry) {
  if (entry.action === "STAGE_RESET") {
    const verb =
      entry.newStatus === "LOCKED" ? "locked" : "reopened";
    return `${entry.studentName} (${entry.trackingId}) — Step ${entry.stageId} ${verb}`;
  }
  if (entry.action === "CATEGORY_CHANGED") {
    return `${entry.studentName} (${entry.trackingId}) — ${entry.previousStatus} → ${entry.newStatus}`;
  }
  return `${entry.studentName} (${entry.trackingId}) — Step ${entry.stageId} (${entry.stageName})`;
}

export function AdminOverviewView({
  kpis,
  busiestStage,
  pipelineStages = [],
  departmentRows = [],
  totalsRow,
  staffCompletions = [],
  recentActivity = [],
  onResetDemo,
}) {
  const pipelineStops = pipelineStages.map((stage) => ({
    id: stage.id,
    code: stage.code,
    label: stage.fullName || stage.name,
    shortLabel: STAGE_SHORT_LABELS[stage.id] || stage.name,
    status: stage.isBusiest ? "current" : "locked",
    count: stage.waitingCount,
  }));

  const departmentColumns = [
    {
      key: "department",
      label: "Department",
      sortable: true,
      render: (row) => (
        <div className="min-w-0">
          <p className="font-medium text-ink">{row.department}</p>
          <p className="font-mono text-[11px] text-muted">{row.code}</p>
        </div>
      ),
    },
    {
      key: "registered",
      label: "Registered",
      sortable: true,
      align: "right",
      mono: true,
    },
    {
      key: "inProgress",
      label: "In progress",
      sortable: true,
      align: "right",
      mono: true,
    },
    {
      key: "completed",
      label: "Completed",
      sortable: true,
      align: "right",
      mono: true,
    },
    {
      key: "completionRate",
      label: "Completion",
      sortable: true,
      render: (row) => (
        <div className="min-w-[140px]">
          <ProgressBar
            value={row.completionRate}
            max={100}
            status={row.completionRate >= 10 ? "done" : "brand"}
            label={`${row.department} completion rate`}
            showValue
          />
        </div>
      ),
    },
  ];

  const staffColumns = [
    {
      key: "name",
      label: "Staff member",
      sortable: true,
      render: (row) => (
        <div className="min-w-0">
          <p className="font-medium text-ink">{row.name}</p>
          <p className="font-mono text-[11px] text-muted">{row.email}</p>
        </div>
      ),
    },
    {
      key: "stageLabel",
      label: "Assigned stage",
      sortable: true,
      sortValue: (row) => row.stageId,
    },
    {
      key: "completions",
      label: "Completions",
      sortable: true,
      align: "right",
      mono: true,
    },
    {
      key: "corrections",
      label: "Corrections",
      sortable: true,
      align: "right",
      mono: true,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admission Overview"
        description="Live throughput across all 10 admission counters, derived from the demo admission roster."
        badge={<MonoTag variant="info">DEMO TELEMETRY</MonoTag>}
        actions={
          onResetDemo && (
            <Button type="button" variant="secondary" size="sm" onClick={onResetDemo}>
              <RotateCcw size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>Reset demo</span>
            </Button>
          )
        }
      />

      {/* Top 4 KPI Tiles */}
      <section aria-label="Admission summary metrics">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiTile
            label="Students registered"
            value={kpis.totalStudents}
            icon={Users}
            tone="brand"
            accent="brand"
            caption="120 students per department (10 branches)"
          />
          <KpiTile
            label="Journeys in progress"
            value={kpis.inProgressCount}
            icon={Clock}
            tone="current"
            accent="current"
            caption="Active students currently at Stages 1–10"
          />
          <KpiTile
            label="Admissions completed"
            value={kpis.completedCount}
            icon={CheckCircle2}
            tone="done"
            accent="done"
            caption="Collected Institute ID Card (all 10 steps)"
          />
          <KpiTile
            label="Corrections logged"
            value={kpis.correctionsLogged}
            icon={ClipboardList}
            tone="danger"
            accent="danger"
            caption="Distinct status correction events recorded"
          />
        </div>
      </section>

      {/* Admission Pipeline (RouteLine + Pure CSS Proportional Bar Chart) */}
      <section
        aria-label="Admission pipeline and stage distribution"
        className="@container/pipeline rounded-panel border border-border bg-surface p-5 sm:p-6 shadow-card space-y-6"
      >
        <SectionTitle
          title="Admission pipeline"
          description="Current student queue count at each stage, highlighting the busiest verification desk."
          actions={
            busiestStage && (
              <MonoTag variant="warn">
                <Flame size={12} strokeWidth={2} className="mr-1" aria-hidden="true" />
                BUSIEST: STEP {busiestStage.code} ({busiestStage.waitingCount})
              </MonoTag>
            )
          }
        />

        <RouteLine
          stops={pipelineStops}
          orientation="horizontal"
          theme="light"
          stagger
          animateDraw
          ariaLabel="Ten-stage admission pipeline with waiting counts"
        />

        {/* Pure CSS proportional bar chart (no chart library) */}
        <div className="border-t border-border pt-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted">
              Waiting students per stage (proportional CSS bars)
            </h3>
            <span className="font-mono text-[11px] tabular-nums text-muted">
              Total in pipeline: {kpis.inProgressCount}
            </span>
          </div>

          <div
            role="list"
            aria-label="Waiting students by stage"
            className="space-y-2.5"
          >
            {pipelineStages.map((stage) => (
              <div
                key={stage.id}
                role="listitem"
                className="grid grid-cols-1 gap-1.5 sm:grid-cols-12 sm:items-center sm:gap-3"
              >
                <div className="sm:col-span-4 flex items-center justify-between gap-2 min-w-0">
                  <span
                    className={`truncate text-xs ${
                      stage.isBusiest
                        ? "font-semibold text-ink"
                        : "font-medium text-ink"
                    }`}
                  >
                    <span className="mr-1.5 font-mono text-[11px] text-muted tabular-nums">
                      {stage.code}
                    </span>
                    {stage.name}
                  </span>
                  {stage.isBusiest && <MonoTag variant="warn">BUSIEST</MonoTag>}
                </div>

                <div className="sm:col-span-7 flex items-center">
                  <div className="h-3 w-full overflow-hidden rounded-full bg-locked-bg">
                    <div
                      className={`h-full rounded-full transition-[width] duration-300 ease-[var(--ease-out)] ${
                        stage.isBusiest ? "bg-bar-current" : "bg-bar-brand"
                      }`}
                      style={{ width: `${Math.max(2, stage.sharePercent)}%` }}
                    />
                  </div>
                </div>

                <div className="sm:col-span-1 text-right font-mono text-xs font-medium tabular-nums text-ink">
                  {stage.waitingCount}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Students by Department Table */}
      <section aria-label="Students by department" className="space-y-4">
        <SectionTitle
          title="Students by department"
          description="Registered roster, active journeys, completed admissions, and overall completion rate per branch."
        />

        <DataTable
          caption="Students by department breakdown"
          columns={departmentColumns}
          rows={departmentRows}
          rowKey="id"
          initialSort={{ key: "completed", dir: "desc" }}
          footerRow={
            totalsRow && (
              <tr>
                <td className="px-4 py-3.5 text-ink">{totalsRow.department}</td>
                <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-ink">
                  {totalsRow.registered}
                </td>
                <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-ink">
                  {totalsRow.inProgress}
                </td>
                <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-ink">
                  {totalsRow.completed}
                </td>
                <td className="px-4 py-3.5">
                  <div className="min-w-[140px]">
                    <ProgressBar
                      value={totalsRow.completionRate}
                      max={100}
                      status="brand"
                      label="Overall completion rate across all departments"
                      showValue
                    />
                  </div>
                </td>
              </tr>
            )
          }
        />
      </section>

      {/* Bottom Split: Recent Activity + Staff-wise Completions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <section
          aria-label="Recent activity"
          className="lg:col-span-7 rounded-panel border border-border bg-surface p-5 sm:p-6 shadow-card space-y-4"
        >
          <SectionTitle
            title="Recent activity"
            description="Latest 8 stage completions, category checks, and status corrections."
            actions={
              <MonoTag variant="neutral">
                <Activity size={12} strokeWidth={1.75} className="mr-1" aria-hidden="true" />
                APPEND-ONLY LOG
              </MonoTag>
            }
          />

          <ul className="divide-y divide-border">
            {recentActivity.map((entry) => (
              <li key={entry.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <MonoTag variant={activityVariant(entry.action)}>
                      {activityBadgeText(entry)}
                    </MonoTag>
                    <span className="text-xs font-medium text-ink">
                      {entry.performedBy}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] tabular-nums text-muted">
                    {entry.timestampLabel}
                  </span>
                </div>

                <p className="text-sm text-ink">
                  {formatActivitySummary(entry)}
                </p>

                {entry.reason && (
                  <p className="rounded-tag border border-border bg-surface-subtle px-2.5 py-1.5 text-xs text-muted">
                    <span className="font-medium text-ink">Reason:</span>{" "}
                    {entry.reason}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section
          aria-label="Staff-wise completions"
          className="lg:col-span-5 space-y-4"
        >
          <SectionTitle
            title="Staff-wise completions"
            description="Verified completions and correction actions handled at each stage desk."
            actions={
              <MonoTag variant="info">
                <UserCheck size={12} strokeWidth={1.75} className="mr-1" aria-hidden="true" />
                10 COUNTERS
              </MonoTag>
            }
          />

          <DataTable
            caption="Staff-wise stage completions and corrections"
            columns={staffColumns}
            rows={staffCompletions}
            rowKey="id"
            minWidthClass="min-w-[420px]"
          />
        </section>
      </div>
    </div>
  );
}
