import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  FileCheck2,
  HelpCircle,
  Mail,
  Phone,
  Upload,
  UserRound,
} from "lucide-react";
import { useEffect } from "react";
import { useLocation } from "react-router";
import { PageHeader } from "../../components/ui/PageHeader.jsx";
import { ProgressBar } from "../../components/ui/ProgressBar.jsx";
import { SectionTitle } from "../../components/ui/SectionTitle.jsx";
import { StatusBadge } from "../../components/ui/StatusBadge.jsx";
import { MonoTag } from "../../components/ui/MonoTag.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { STUDENT_DASHBOARD_DATA } from "../../data/studentDashboardData.js";
import { useDocumentTitle } from "../../hooks/useDocumentTitle.js";

const SECTION_BY_PATH = {
  "/student/application": "application-summary",
  "/student/documents": "document-verification",
  "/student/status": "application-progress",
  "/student/notifications": "notifications",
  "/student/profile": "student-profile",
  "/student/help": "help-support",
};

function ApplicationSummaryCard() {
  const { student } = STUDENT_DASHBOARD_DATA;
  const items = [
    ["Selected course", student.course],
    ["Application submitted", student.submittedAt],
    ["Application ID", student.applicationId],
    ["Current verification", "Document Verification"],
  ];

  return (
    <section
      id="application-summary"
      aria-label="Application summary"
      className="rounded-panel border border-border bg-surface p-5 sm:p-6 shadow-card"
    >
      <SectionTitle
        title="Application summary"
        description="Your key admission application details."
      />
      <dl className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {items.map(([label, value]) => (
          <div
            key={label}
            className="rounded-control border border-border bg-surface-subtle p-3.5"
          >
            <dt className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted">
              {label}
            </dt>
            <dd className="mt-1 text-sm font-semibold text-ink">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function ProgressTracker() {
  const { progress } = STUDENT_DASHBOARD_DATA;
  const completedCount = progress.filter((step) => step.status === "done").length;
  const overallProgress = Math.round((completedCount / progress.length) * 100);

  return (
    <section
      id="application-progress"
      aria-label="Application progress"
      className="rounded-panel border border-border bg-surface p-5 sm:p-6 shadow-card"
    >
      <SectionTitle
        title="Admission progress"
        description="Track your application across the admission stages."
        actions={
          <MonoTag variant="current">
            <Clock3 size={12} strokeWidth={1.75} className="mr-1" aria-hidden="true" />
            Stage 3 of 5
          </MonoTag>
        }
      />

      <div className="mt-5">
        <ProgressBar
          value={completedCount}
          max={progress.length}
          status="done"
          label="Application progress"
          showValue
        />
      </div>

      <ol className="mt-5 grid gap-3 md:grid-cols-5">
        {progress.map((step) => {
          const variant = step.status;
          const label =
            variant === "done"
              ? "Completed"
              : variant === "current"
                ? "In progress"
                : "Pending";
          return (
            <li
              key={step.id}
              className={`relative rounded-control border p-3.5 ${
                variant === "current"
                  ? "border-current/35 bg-current-bg"
                  : variant === "done"
                    ? "border-done/25 bg-done-bg"
                    : "border-border bg-surface-subtle"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-medium ${
                    variant === "current"
                      ? "border-current bg-surface text-current"
                      : variant === "done"
                        ? "border-done bg-surface text-done"
                        : "border-border-strong bg-surface text-muted"
                  }`}
                >
                  {step.id}
                </span>
                {variant === "done" && (
                  <CheckCircle2 size={16} className="mt-1 text-done" aria-hidden="true" />
                )}
              </div>
              <p className="mt-3 text-sm font-semibold text-ink">{step.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {step.description}
              </p>
              <p className="mt-3">
                <StatusBadge
                  variant={variant}
                  label={label}
                />
              </p>
            </li>
          );
        })}
      </ol>
      <p className="sr-only">{overallProgress}% overall progress</p>
    </section>
  );
}

function DocumentOverview() {
  const { documents } = STUDENT_DASHBOARD_DATA;
  return (
    <section
      id="document-verification"
      aria-label="Document verification"
      className="rounded-panel border border-border bg-surface p-5 sm:p-6 shadow-card"
    >
      <SectionTitle
        title="Document verification"
        description="Review the status of your submitted admission documents."
        actions={
          <Button variant="secondary" size="sm">
            <Upload size={15} strokeWidth={1.75} aria-hidden="true" />
            Upload document
          </Button>
        }
      />
      <div className="mt-5 divide-y divide-border border-t border-border">
        {documents.map((document) => (
          <div
            key={document.name}
            className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex min-w-0 items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control border border-border bg-surface-subtle text-brand">
                <FileCheck2 size={18} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink">{document.name}</p>
                <p className="mt-0.5 text-xs text-muted">{document.detail}</p>
              </div>
            </div>
            <StatusBadge
              variant={document.variant}
              label={document.status}
            />
          </div>
        ))}
      </div>
    </section>
  );
}

function NotificationsPanel() {
  const { notifications } = STUDENT_DASHBOARD_DATA;
  return (
    <section
      id="notifications"
      aria-label="Notifications and announcements"
      className="rounded-panel border border-border bg-surface p-5 sm:p-6 shadow-card"
    >
      <SectionTitle
        title="Notifications"
        description="Important updates and admission deadlines."
      />
      <div className="mt-5 space-y-3">
        {notifications.map((notification) => (
          <article
            key={notification.title}
            className="rounded-control border border-border bg-surface-subtle p-3.5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink">
                  {notification.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  {notification.description}
                </p>
              </div>
              <ChevronRight
                size={16}
                strokeWidth={1.75}
                className="mt-0.5 shrink-0 text-muted"
                aria-hidden="true"
              />
            </div>
            <p className="mt-2 font-mono text-[11px] tabular-nums text-muted">
              {notification.time}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}

function PendingActions() {
  return (
    <section
      aria-label="Pending actions"
      className="rounded-panel border border-danger/25 bg-danger-bg p-5 shadow-card"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-danger/20 bg-surface text-danger">
          <AlertTriangle size={20} strokeWidth={1.75} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-danger">
            Action required
          </p>
          <h2 className="mt-1 text-base font-semibold text-ink">
            Re-upload your Identity Proof
          </h2>
          <p className="mt-1 text-sm text-muted">
            The uploaded image is unreadable. Submit a clear copy before 22 Jun 2026.
          </p>
          <Button type="button" variant="danger" size="sm" className="mt-4">
            <Upload size={15} strokeWidth={1.75} aria-hidden="true" />
            Re-upload now
          </Button>
        </div>
      </div>
    </section>
  );
}

export default function StudentDashboardPage() {
  useDocumentTitle("Student Dashboard");
  const location = useLocation();
  const { student } = STUDENT_DASHBOARD_DATA;

  useEffect(() => {
    const sectionId = SECTION_BY_PATH[location.pathname];
    if (!sectionId) return;
    const frame = requestAnimationFrame(() => {
      document.getElementById(sectionId)?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [location.pathname]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${student.name}`}
        description={`Application ${student.applicationId} · ${student.course}`}
        badge={<StatusBadge variant="current" label="Document Verification" />}
        actions={
          <div className="inline-flex min-h-[44px] items-center gap-2 rounded-control border border-border bg-surface px-3 text-xs text-muted shadow-card">
            <CalendarDays size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>Updated today</span>
          </div>
        }
      />

      <section aria-label="Admission application overview" className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-panel border border-l-4 border-l-bar-brand border-border bg-surface p-5 shadow-card">
          <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted">
            Application ID
          </p>
          <p className="mt-2 font-mono text-xl font-medium text-ink">{student.applicationId}</p>
        </div>
        <div className="rounded-panel border border-l-4 border-l-bar-current border-border bg-surface p-5 shadow-card">
          <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted">
            Current stage
          </p>
          <p className="mt-2 text-xl font-semibold text-ink">Document Verification</p>
        </div>
        <div className="rounded-panel border border-l-4 border-l-bar-danger border-border bg-surface p-5 shadow-card">
          <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted">
            Pending actions
          </p>
          <p className="mt-2 text-xl font-semibold text-ink">1 item</p>
        </div>
      </section>

      <PendingActions />
      <ProgressTracker />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7 space-y-6">
          <ApplicationSummaryCard />
        </div>
        <div className="lg:col-span-5 space-y-6">
          <NotificationsPanel />
        </div>
      </div>

      <DocumentOverview />

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section
          id="student-profile"
          aria-label="Student profile"
          className="rounded-panel border border-border bg-surface p-5 sm:p-6 shadow-card"
        >
          <SectionTitle title="Student profile" description="Contact and application identity." />
          <dl className="mt-5 grid gap-3">
            <div className="flex items-center gap-3 rounded-control border border-border bg-surface-subtle p-3">
              <UserRound size={18} className="text-brand" aria-hidden="true" />
              <div>
                <dt className="text-xs text-muted">Student name</dt>
                <dd className="text-sm font-semibold text-ink">{student.name}</dd>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-control border border-border bg-surface-subtle p-3">
              <Mail size={18} className="text-brand" aria-hidden="true" />
              <div>
                <dt className="text-xs text-muted">Email</dt>
                <dd className="text-sm font-semibold text-ink">aarav.kulkarni@example.com</dd>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-control border border-border bg-surface-subtle p-3">
              <Phone size={18} className="text-brand" aria-hidden="true" />
              <div>
                <dt className="text-xs text-muted">Mobile</dt>
                <dd className="text-sm font-semibold text-ink">+91 00000 00004</dd>
              </div>
            </div>
          </dl>
        </section>

        <section
          id="help-support"
          aria-label="Help and support"
          className="rounded-panel border border-border bg-surface p-5 sm:p-6 shadow-card"
        >
          <SectionTitle title="Help & Support" description="Get assistance with your admission application." />
          <div className="mt-5 rounded-control border border-border bg-surface-subtle p-4">
            <div className="flex items-start gap-3">
              <HelpCircle size={20} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-ink">Admission Help Desk</p>
                <p className="mt-1 text-xs text-muted">
                  Available Monday to Saturday, 9:00 am to 5:00 pm.
                </p>
                <p className="mt-3 text-sm text-ink">helpdesk@campusflow.edu · +91 00000 00000</p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
