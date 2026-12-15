import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  RefreshCw,
  RotateCcw,
  Users,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { BrandMark } from "../components/brand/BrandMark.jsx";
import { ADMIN_SECTIONS } from "../components/layout/AdminLayout.jsx";
import { SidebarNavPanel } from "../components/layout/SidebarShell.jsx";
import { Alert } from "../components/ui/Alert.jsx";
import { Button } from "../components/ui/Button.jsx";
import { DataTable } from "../components/ui/DataTable.jsx";
import { EmptyState } from "../components/ui/EmptyState.jsx";
import { ErrorState } from "../components/ui/ErrorState.jsx";
import { FilterBar } from "../components/ui/FilterBar.jsx";
import { FloorBadge } from "../components/ui/FloorBadge.jsx";
import { IconTile } from "../components/ui/IconTile.jsx";
import { KpiTile } from "../components/ui/KpiTile.jsx";
import { MonoTag } from "../components/ui/MonoTag.jsx";
import { PageHeader } from "../components/ui/PageHeader.jsx";
import { ProgressBar } from "../components/ui/ProgressBar.jsx";
import { RouteLine } from "../components/ui/RouteLine.jsx";
import { SectionTitle } from "../components/ui/SectionTitle.jsx";
import { SegmentedControl } from "../components/ui/SegmentedControl.jsx";
import { Spinner } from "../components/ui/Spinner.jsx";
import { StatusBadge } from "../components/ui/StatusBadge.jsx";
import { TextField } from "../components/ui/TextField.jsx";
import { useToast } from "../components/ui/Toast.jsx";
import { TrackingId } from "../components/ui/TrackingId.jsx";
import { ADMISSION_STAGES } from "../data/stages.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";

const CHROME_PALETTE = [
  { token: "chrome-950", hex: "#0A1B2A", ratio: "14.94:1 (on-chrome)", bg: "bg-chrome-950", text: "text-on-chrome" },
  { token: "chrome-900", hex: "#0F2438", ratio: "13.52:1 (on-chrome)", bg: "bg-chrome-900", text: "text-on-chrome" },
  { token: "chrome-700", hex: "#1F3E5A", ratio: "Divider on dark", bg: "bg-chrome-700", text: "text-on-chrome" },
  { token: "signal", hex: "#F5B324", ratio: "9.44:1 on chrome-950", bg: "bg-signal", text: "text-chrome-950" },
];

const LIGHT_PALETTE = [
  { token: "canvas", hex: "#EEF2F6", ratio: "14.33:1 (ink)", bg: "bg-canvas", text: "text-ink" },
  { token: "surface", hex: "#FFFFFF", ratio: "16.12:1 (ink)", bg: "bg-surface", text: "text-ink" },
  { token: "surface-subtle", hex: "#F7F9FB", ratio: "15.28:1 (ink)", bg: "bg-surface-subtle", text: "text-ink" },
  { token: "ink", hex: "#0F2236", ratio: "16.12:1 on surface", bg: "bg-ink", text: "text-white" },
  { token: "muted", hex: "#52667A", ratio: "5.27:1 on canvas", bg: "bg-muted", text: "text-white" },
  { token: "border", hex: "#D9E0E8", ratio: "Hairline divider", bg: "bg-border", text: "text-ink" },
  { token: "border-strong", hex: "#7A8B9F", ratio: "3.49:1 on surface", bg: "bg-border-strong", text: "text-white" },
  { token: "brand", hex: "#1553A6", ratio: "7.45:1 (white text)", bg: "bg-brand", text: "text-white" },
  { token: "brand-hover", hex: "#0F4287", ratio: "9.77:1 (white text)", bg: "bg-brand-hover", text: "text-white" },
  { token: "brand-soft", hex: "#E6EEF9", ratio: "6.37:1 (brand text)", bg: "bg-brand-soft", text: "text-brand" },
];

const STATUS_PALETTE = [
  { token: "current", hex: "#7A4B00 / #FFF1CC", ratio: "6.60:1", bg: "bg-current-bg", text: "text-current" },
  { token: "done", hex: "#14632F / #DDF4E4", ratio: "6.35:1", bg: "bg-done-bg", text: "text-done" },
  { token: "locked", hex: "#46566A / #E9EEF3", ratio: "6.43:1", bg: "bg-locked-bg", text: "text-locked" },
  { token: "danger", hex: "#A4261B / #FDE7E4", ratio: "6.17:1", bg: "bg-danger-bg", text: "text-danger" },
  { token: "bar-current", hex: "#B87A00", ratio: "3.61:1 on surface", bg: "bg-bar-current", text: "text-white" },
  { token: "bar-done", hex: "#1E9E55", ratio: "3.46:1 on surface", bg: "bg-bar-done", text: "text-white" },
  { token: "bar-danger", hex: "#D9382B", ratio: "4.61:1 on surface", bg: "bg-bar-danger", text: "text-white" },
  { token: "bar-locked", hex: "#7A8B9F", ratio: "3.49:1 on surface", bg: "bg-bar-locked", text: "text-white" },
];

const SAMPLE_TABLE_COLUMNS = [
  { key: "trackingId", label: "Tracking ID", sortable: true, mono: true },
  {
    key: "name",
    label: "Student",
    sortable: true,
    render: (row) => (
      <div>
        <p className="font-medium text-ink">{row.name}</p>
        <p className="font-mono text-xs text-muted">{row.capNumber}</p>
      </div>
    ),
  },
  { key: "department", label: "Department", sortable: true },
  { key: "progress", label: "Route Progress", sortable: true, sortValue: (r) => r.progress, render: (row) => <ProgressBar value={row.progress} status={row.barStatus} showValue className="w-32" /> },
  { key: "status", label: "Status", sortable: true, render: (row) => <StatusBadge variant={row.status} label={row.statusLabel} /> },
];

const SAMPLE_ROWS = [
  { id: 1, trackingId: "CF-SAMPLE-01", name: "Sample Student A", capNumber: "TEST000001", department: "Computer Engineering", progress: 70, barStatus: "current", status: "current", statusLabel: "Stage 7 active" },
  { id: 2, trackingId: "CF-SAMPLE-02", name: "Sample Student B", capNumber: "TEST000002", department: "Mechanical Engineering", progress: 100, barStatus: "done", status: "done", statusLabel: "Completed" },
  { id: 3, trackingId: "CF-SAMPLE-03", name: "Sample Student C", capNumber: "TEST000003", department: "Information Technology", progress: 20, barStatus: "danger", status: "error", statusLabel: "Document mismatch" },
];

const SAMPLE_ROUTE_STOPS = ADMISSION_STAGES.slice(0, 5).map((s, idx) => ({
  id: s.id,
  code: s.code,
  label: s.name,
  status: idx < 2 ? "done" : idx === 2 ? "current" : "locked",
  count: idx < 2 ? "12" : idx === 2 ? "04" : "—",
}));

export default function DesignSystemPage() {
  useDocumentTitle("Design System (Dev)");
  const { showToast } = useToast();
  const [segmentValue, setSegmentValue] = useState("table");
  const [tableState, setTableState] = useState("populated");
  const [searchQuery, setSearchQuery] = useState("");
  const [deptFilter, setDeptFilter] = useState("all");
  const [previewCollapsed, setPreviewCollapsed] = useState(false);
  const [previewActiveTo, setPreviewActiveTo] = useState("/admin");
  const [motionReplayKey, setMotionReplayKey] = useState(0);
  const [reducedPreview, setReducedPreview] = useState(false);
  const [demoBadgeStatus, setDemoBadgeStatus] = useState("locked");
  const [loadingBtnDemo, setLoadingBtnDemo] = useState(false);

  const filteredRows = SAMPLE_ROWS.filter((row) => {
    const matchesSearch =
      !searchQuery ||
      row.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      row.trackingId.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDept = deptFilter === "all" || row.department === deptFilter;
    return matchesSearch && matchesDept;
  });

  return (
    <div className="min-h-screen bg-canvas-tinted">
      <header className="sticky top-0 z-20 border-b border-border bg-surface">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between px-4 py-3 md:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <BrandMark compact />
            <span className="hidden sm:inline-flex">
              <MonoTag variant="info">DEV DESIGN SHEET</MonoTag>
            </span>
          </div>
          <Button as={Link} to="/" variant="secondary" size="sm" className="whitespace-nowrap">
            <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Back to app</span>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] space-y-10 p-4 md:p-6 animate-page-enter">
        <PageHeader
          title="Campus Flow Design System v2"
          description="Wayfinding tokens, WCAG AA contrast verification, institutional components, and collapsible dark-chrome shell preview (sample data only)."
          badge={<MonoTag variant="warn">SAMPLE CONTENT</MonoTag>}
          actions={<Button variant="secondary">Sample Action</Button>}
        />

        {/* Colour Tokens + Contrast Ratios */}
        <section className="space-y-5">
          <SectionTitle
            title="Colour Tokens & WCAG AA Ratios"
            description="All text pairs achieve >= 4.5:1; UI graphics and strong borders achieve >= 3.0:1."
          />

          <div className="space-y-4">
            <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted">
              Dark Chrome
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {CHROME_PALETTE.map((swatch) => (
                <div
                  key={swatch.token}
                  className="overflow-hidden rounded-panel border border-border bg-surface shadow-card"
                >
                  <div className={`flex h-14 items-end px-3 py-2 ${swatch.bg} ${swatch.text}`}>
                    <span className="font-mono text-xs tabular-nums">{swatch.hex}</span>
                  </div>
                  <div className="px-3 py-2.5">
                    <p className="font-mono text-xs font-medium text-ink">--color-{swatch.token}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-muted">{swatch.ratio}</p>
                  </div>
                </div>
              ))}
            </div>

            <p className="pt-2 font-mono text-[11px] font-medium uppercase tracking-wider text-muted">
              Light Canvas &amp; Brand
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {LIGHT_PALETTE.map((swatch) => (
                <div
                  key={swatch.token}
                  className="overflow-hidden rounded-panel border border-border bg-surface shadow-card"
                >
                  <div className={`flex h-14 items-end px-3 py-2 border-b border-border ${swatch.bg} ${swatch.text}`}>
                    <span className="font-mono text-xs tabular-nums">{swatch.hex}</span>
                  </div>
                  <div className="px-3 py-2.5">
                    <p className="font-mono text-xs font-medium text-ink">--color-{swatch.token}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-muted">{swatch.ratio}</p>
                  </div>
                </div>
              ))}
            </div>

            <p className="pt-2 font-mono text-[11px] font-medium uppercase tracking-wider text-muted">
              Status &amp; Bar Indicators
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {STATUS_PALETTE.map((swatch) => (
                <div
                  key={swatch.token}
                  className="overflow-hidden rounded-panel border border-border bg-surface shadow-card"
                >
                  <div className={`flex h-12 items-end px-3 py-2 border-b border-border ${swatch.bg} ${swatch.text}`}>
                    <span className="font-mono text-xs tabular-nums">{swatch.hex}</span>
                  </div>
                  <div className="px-3 py-2.5">
                    <p className="font-mono text-xs font-medium text-ink">--color-{swatch.token}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-muted">{swatch.ratio}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* BrandMark & Type Scale */}
        <section className="space-y-4">
          <SectionTitle title="BrandMark & Typography Scale" />
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="rounded-panel border border-border bg-surface p-5 shadow-card space-y-5">
              <div>
                <p className="mb-2 font-mono text-[11px] uppercase tracking-wider text-muted">
                  Light Surface
                </p>
                <BrandMark tone="light" />
              </div>
              <div className="rounded-control bg-chrome-950 p-4">
                <p className="mb-2 font-mono text-[11px] uppercase tracking-wider text-on-chrome-muted">
                  Dark Chrome &amp; Compact
                </p>
                <BrandMark tone="dark" compact />
              </div>
            </div>

            <div className="lg:col-span-2 divide-y divide-border rounded-panel border border-border bg-surface shadow-card">
              <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-3">
                <span className="text-2xl font-semibold text-ink">2xl Page Title — Campus Flow</span>
                <span className="font-mono text-[11px] text-muted">24px / 600</span>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-3">
                <span className="text-lg font-semibold text-ink">lg Section Title — Admission Pipeline</span>
                <span className="font-mono text-[11px] text-muted">18px / 600</span>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-3">
                <span className="text-base text-ink">base Body — Keep original marksheets ready for counter verification.</span>
                <span className="font-mono text-[11px] text-muted">16px / 400</span>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-3">
                <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted">
                  11px Minimum Mono Tag — TEST000001 &middot; 04:15 PM IST
                </span>
                <span className="font-mono text-[11px] text-muted">11px / 500</span>
              </div>
            </div>
          </div>
        </section>

        {/* KpiTile & ProgressBar */}
        <section className="space-y-4">
          <SectionTitle
            title="KPI Tiles, IconTile & ProgressBar"
            description="Sample figures alongside the no-data state used before live records exist."
          />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiTile
              label="Sample Registered"
              value="1,200"
              icon={Users}
              tone="brand"
              accent="brand"
              caption="Across 10 B.Tech departments"
            />
            <KpiTile
              label="Sample In Progress"
              value="184"
              icon={Clock}
              tone="current"
              accent="current"
              progress={64}
              caption="64% stage completion today"
            />
            <KpiTile
              label="Sample Completed"
              value="412"
              icon={CheckCircle2}
              tone="done"
              accent="done"
              progress={100}
              caption="ID cards issued"
            />
            <KpiTile
              label="No Data State"
              noData
              icon={Users}
              accent="locked"
              caption="Em dash shown before activity"
            />
          </div>
        </section>

        {/* Tags, Badges, Buttons & Inputs */}
        <section className="space-y-4">
          <SectionTitle title="Buttons, MonoTag, Badges & Inputs" />
          <div className="rounded-panel border border-border bg-surface p-5 shadow-card space-y-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <MonoTag variant="live">LIVE</MonoTag>
              <MonoTag variant="info">INFO</MonoTag>
              <MonoTag variant="warn">WARN</MonoTag>
              <MonoTag variant="danger">DANGER</MonoTag>
              <MonoTag variant="neutral">NEUTRAL</MonoTag>
              <MonoTag variant="soon">SOON</MonoTag>
              <span className="rounded-tag bg-chrome-950 p-1.5">
                <MonoTag variant="soon" tone="dark">SOON DARK</MonoTag>
              </span>
              <StatusBadge variant="current" label="Current" />
              <StatusBadge variant="done" label="Done" />
              <StatusBadge variant="locked" label="Locked" />
              <StatusBadge variant="error" label="Error" />
              <FloorBadge floor="G" label="Reception" />
              <TrackingId value="CF-2026-0418" />
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
              <Button variant="primary">Primary</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="danger">Danger</Button>
              <Button variant="primary" disabled>Disabled</Button>
              <Button variant="primary" loading>Loading</Button>
              <IconTile icon={Users} tone="brand" />
              <Spinner size={20} />
            </div>

            <div className="grid gap-4 border-t border-border pt-4 md:grid-cols-3">
              <TextField
                label="Default TextField"
                placeholder="TEST000001"
                hint="Helper hint linked via aria-describedby."
              />
              <TextField
                label="Error TextField"
                defaultValue="bad-email"
                error="Enter a valid institutional email."
              />
              <TextField
                label="Password TextField"
                type="password"
                defaultValue="sample-secret"
                hint="Toggle uses aria-pressed."
              />
            </div>
          </div>
        </section>

        {/* FilterBar, SegmentedControl & DataTable */}
        <section className="space-y-4">
          <SectionTitle
            title="FilterBar, SegmentedControl & DataTable"
            actions={
              <SegmentedControl
                label="Table preview state"
                value={tableState}
                onChange={setTableState}
                options={[
                  { value: "populated", label: "Sample Rows" },
                  { value: "loading", label: "Loading" },
                  { value: "empty", label: "Empty" },
                ]}
              />
            }
          />

          <FilterBar
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Filter sample students or Tracking ID..."
            selects={[
              {
                id: "ds-dept",
                label: "Filter sample department",
                value: deptFilter,
                onChange: setDeptFilter,
                options: [
                  { value: "all", label: "All Departments" },
                  { value: "Computer Engineering", label: "Computer Engineering" },
                  { value: "Mechanical Engineering", label: "Mechanical Engineering" },
                  { value: "Information Technology", label: "Information Technology" },
                ],
              },
            ]}
            actions={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSearchQuery("");
                  setDeptFilter("all");
                }}
              >
                <RefreshCw size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>Reset</span>
              </Button>
            }
          />

          <DataTable
            caption="Sample sortable student table"
            columns={SAMPLE_TABLE_COLUMNS}
            rows={tableState === "empty" ? [] : filteredRows}
            loading={tableState === "loading"}
            initialSort={{ key: "trackingId", dir: "asc" }}
            emptyTitle="No matching sample records"
            emptyDescription="Adjust the search query or switch back to Sample Rows."
          />
        </section>

        {/* RouteLine, Alerts, EmptyState & ErrorState */}
        <section className="space-y-4">
          <SectionTitle
            title="RouteLine, Alerts & Feedback States"
            actions={
              <SegmentedControl
                label="RouteLine orientation"
                value={segmentValue}
                onChange={setSegmentValue}
                options={[
                  { value: "table", label: "Horizontal" },
                  { value: "vertical", label: "Vertical Dark" },
                ]}
              />
            }
          />

          {segmentValue === "table" ? (
            <div className="rounded-panel border border-border bg-surface p-5 shadow-card">
              <RouteLine
                stops={SAMPLE_ROUTE_STOPS}
                orientation="horizontal"
                theme="light"
              />
            </div>
          ) : (
            <div className="rounded-panel border border-chrome-700 bg-chrome-950 p-5 shadow-card">
              <RouteLine
                stops={SAMPLE_ROUTE_STOPS}
                orientation="vertical"
                theme="dark"
              />
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <Alert variant="info" title="Sample Info Alert">
              Bring original documents to Stage 3 before proceeding to ERP Registration.
            </Alert>
            <Alert variant="error" title="Sample Error Alert">
              Too many failed attempts. Please wait a few minutes and try again.
            </Alert>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <EmptyState
              title="Sample Empty State"
              description="No students are waiting at this counter yet."
              action={<Button variant="secondary">Sample Action</Button>}
            />
            <ErrorState
              title="Sample Error State"
              message="Could not reach the backend health endpoint."
              onRetry={() => {}}
            />
          </div>
        </section>

        {/* Shell Preview (Expanded & Collapsed Sidebar) */}
        <section className="space-y-4">
          <SectionTitle
            title="App Shell Sidebar Preview (Expanded & Collapsed)"
            description="Interactive toggle verifying accessible names and tooltips on the 72px icon rail."
            actions={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPreviewCollapsed((prev) => !prev)}
              >
                {previewCollapsed ? "Expand Preview" : "Collapse Preview"}
              </Button>
            }
          />

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="overflow-hidden rounded-panel border border-border bg-surface shadow-card flex h-[480px]">
              <div
                className={`shrink-0 border-r border-chrome-700 transition-[width] duration-200 ${
                  previewCollapsed ? "w-[72px]" : "w-[248px]"
                }`}
              >
                <SidebarNavPanel
                  sections={ADMIN_SECTIONS}
                  navLabel="Preview admin navigation"
                  collapsed={previewCollapsed}
                  onToggleCollapse={() => setPreviewCollapsed((prev) => !prev)}
                  serverStatus="online"
                  lastCheckedAt={new Date()}
                  user={{ name: "Sample Coordinator", role: "ADMIN" }}
                  onLogout={() => {}}
                  staticLinks
                  activeTo={previewActiveTo}
                  onPreviewSelect={setPreviewActiveTo}
                />
              </div>
              <div className="flex-1 bg-canvas-tinted p-5">
                <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
                  Interactive ({previewCollapsed ? "Collapsed 72px" : "Expanded 248px"})
                </p>
                <p className="mt-2 text-sm text-ink">
                  Click any navigation item or toggle collapse to observe the
                  sliding amber active marker and 200ms rail transition.
                </p>
              </div>
            </div>

            <div className="overflow-hidden rounded-panel border border-border bg-surface shadow-card flex h-[480px]">
              <div className="w-[72px] shrink-0 border-r border-chrome-700">
                <SidebarNavPanel
                  sections={ADMIN_SECTIONS}
                  navLabel="Collapsed rail reference"
                  collapsed
                  onToggleCollapse={() => {}}
                  serverStatus="offline"
                  lastCheckedAt={new Date()}
                  user={{ name: "Sample Coordinator", role: "ADMIN" }}
                  onLogout={() => {}}
                  staticLinks
                  activeTo="/admin"
                />
              </div>
              <div className="flex-1 bg-canvas-tinted p-5">
                <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
                  Collapsed Rail &amp; Offline Status Reference
                </p>
                <p className="mt-2 text-sm text-ink">
                  Every icon retains its accessible name via aria-label and hover
                  title, and the footer reflects real Server unreachable status.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Motion System Section */}
        <section
          id="motion-section"
          className={`space-y-5 ${reducedPreview ? "reduce-motion-preview" : ""}`}
        >
          <SectionTitle
            title="Motion System"
            description="120–300ms transform/opacity feedback, entrance stagger, KPI count-up, status flash, sliding thumb, and Toast notifications."
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  aria-pressed={reducedPreview}
                  onClick={() => setReducedPreview((prev) => !prev)}
                >
                  {reducedPreview ? "Reduced Motion: ON" : "Preview Reduced Motion"}
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setMotionReplayKey((k) => k + 1)}
                >
                  <RotateCcw size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>Replay</span>
                </Button>
              </div>
            }
          />

          <div
            key={motionReplayKey}
            className="grid gap-4 lg:grid-cols-2"
          >
            {/* Entrance Stagger + Constant-Width Button */}
            <div className="rounded-panel border border-border bg-surface p-5 shadow-card space-y-4">
              <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted">
                .reveal + .stagger (40ms step) &amp; Constant-Width Loading
              </p>
              <div className="space-y-2">
                {["01 Reception", "02 Seat Acceptance / FC", "03 Original Documents", "04 Scholarship Verification"].map(
                  (label, i) => (
                    <div
                      key={label}
                      style={{ "--i": i }}
                      className="reveal stagger rounded-control border border-border bg-surface-subtle px-3 py-2 font-mono text-xs text-ink"
                    >
                      {label}
                    </div>
                  ),
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button
                  variant="primary"
                  loading={loadingBtnDemo}
                  onClick={() => {
                    setLoadingBtnDemo(true);
                    setTimeout(() => setLoadingBtnDemo(false), 1200);
                  }}
                >
                  Test Loading Crossfade
                </Button>
              </div>
            </div>

            {/* KPI Count-Up & ProgressBar Draw */}
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <KpiTile
                  label="Animated Count-Up"
                  value={1200}
                  icon={Users}
                  tone="brand"
                  accent="brand"
                  caption="600ms ease-out numeric count"
                  reducedMotionOverride={reducedPreview}
                />
                <KpiTile
                  label="Em Dash (Static)"
                  noData
                  icon={Clock}
                  accent="locked"
                  caption="No count-up on em dash"
                  reducedMotionOverride={reducedPreview}
                />
              </div>
              <div className="rounded-panel border border-border bg-surface p-4 shadow-card space-y-2">
                <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted">
                  ProgressBar Mount Draw (0 &rarr; 64%)
                </p>
                <ProgressBar
                  value={64}
                  status="current"
                  label="Sample motion progress"
                  showValue
                  reducedMotionOverride={reducedPreview}
                />
              </div>
            </div>
          </div>

          {/* RouteLine Draw-In & Pulse */}
          <div className="rounded-panel border border-border bg-surface p-5 shadow-card space-y-3">
            <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted">
              RouteLine Draw-In &amp; Current Stop Pulse
            </p>
            <RouteLine
              key={`route-motion-${motionReplayKey}`}
              stops={SAMPLE_ROUTE_STOPS}
              orientation="horizontal"
              theme="light"
              stagger
              animateDraw
              reducedMotionOverride={reducedPreview}
            />
          </div>

          {/* StatusBadge Flash + Toast Triggers */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-panel border border-border bg-surface p-5 shadow-card space-y-3">
              <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted">
                StatusBadge Change Highlight Flash
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <StatusBadge variant={demoBadgeStatus} />
                <SegmentedControl
                  label="Demo badge status"
                  value={demoBadgeStatus}
                  onChange={setDemoBadgeStatus}
                  options={[
                    { value: "locked", label: "Locked" },
                    { value: "current", label: "Current" },
                    { value: "done", label: "Done" },
                    { value: "error", label: "Error" },
                  ]}
                />
              </div>
            </div>

            <div className="rounded-panel border border-border bg-surface p-5 shadow-card space-y-3">
              <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted">
                Toast Notifications (5s Auto-Dismiss, Hover Pauses)
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    showToast({
                      variant: "success",
                      title: "Stage verified",
                      message: "Sample student moved to Stage 4.",
                    })
                  }
                >
                  Success Toast
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    showToast({
                      variant: "info",
                      title: "Counter updated",
                      message: "Queue refreshed cleanly.",
                    })
                  }
                >
                  Info Toast
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    showToast({
                      variant: "error",
                      title: "Action blocked",
                      message: "Could not verify sample record.",
                    })
                  }
                >
                  Error Toast
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
