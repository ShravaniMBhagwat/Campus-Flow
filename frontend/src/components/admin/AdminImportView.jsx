import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  RefreshCw,
  ShieldAlert,
  Upload,
  UserPlus,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Alert } from "../ui/Alert.jsx";
import { Button } from "../ui/Button.jsx";
import { ErrorState } from "../ui/ErrorState.jsx";
import { KpiTile } from "../ui/KpiTile.jsx";
import { ModalDialog } from "../ui/ModalDialog.jsx";
import { MonoTag } from "../ui/MonoTag.jsx";
import { PageHeader } from "../ui/PageHeader.jsx";
import { Select } from "../ui/Select.jsx";
import { StatusBadge } from "../ui/StatusBadge.jsx";

const MAX_BYTES = 5 * 1024 * 1024;
const MERIT_HEADERS = [
  "MeritNo",
  "Merit %",
  "Application ID",
  "Name of the Candidate",
  "Gender",
  "Technical",
  "Category",
  "SeatType",
  "Dept Code",
  "Department",
  "Admission Round",
  "Mobile Number",
  "Email ID",
];

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function AdminImportView({
  forbidden = false,
  checking = false,
  confirming = false,
  error = "",
  preview = null,
  result = null,
  onCheckFile,
  onConfirmImport,
  onReset,
}) {
  const inputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [localError, setLocalError] = useState("");
  const [issueFilter, setIssueFilter] = useState("ALL");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const combinedIssues = useMemo(() => {
    const src = result || preview;
    if (!src) return [];
    const list = [];
    for (const err of src.errors || []) {
      list.push({
        type: "ERROR",
        rowNumber: err.rowNumber,
        context: err.field,
        detail: err.message,
      });
    }
    for (const conflict of src.conflicts || []) {
      list.push({
        type: "CONFLICT",
        rowNumber: conflict.rowNumber,
        context: conflict.trackingId || "Existing journey",
        detail: conflict.reason,
      });
    }
    list.sort((a, b) => a.rowNumber - b.rowNumber);
    return list;
  }, [preview, result]);

  const filteredIssues = useMemo(() => {
    if (issueFilter === "ERROR") {
      return combinedIssues.filter((item) => item.type === "ERROR");
    }
    if (issueFilter === "CONFLICT") {
      return combinedIssues.filter((item) => item.type === "CONFLICT");
    }
    return combinedIssues;
  }, [combinedIssues, issueFilter]);

  if (forbidden) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Import Students"
          description="Upload .csv or .xlsx admission lists with dry-run validation before committing."
        />
        <ErrorState
          title="Administrator access required"
          message="Your account does not have permission to import admitted student lists."
        />
      </div>
    );
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0] || null;
    setLocalError("");
    setIssueFilter("ALL");
    setConfirmOpen(false);
    onReset?.();

    if (!file) {
      setSelectedFile(null);
      return;
    }

    const lower = file.name.toLowerCase();
    if (!lower.endsWith(".csv") && !lower.endsWith(".xlsx")) {
      setSelectedFile(null);
      setLocalError("Only .csv and .xlsx files are supported.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setSelectedFile(null);
      setLocalError("Selected file exceeds the 5 MB upload limit.");
      return;
    }
    setSelectedFile(file);
  }

  async function handleDryRun(event) {
    event.preventDefault();
    if (!selectedFile || checking || confirming) return;
    setLocalError("");
    await onCheckFile(selectedFile);
  }

  async function handleConfirmSubmit() {
    if (!selectedFile || checking || confirming) return;
    const ok = await onConfirmImport(selectedFile);
    setConfirmOpen(false);
    if (ok && inputRef.current) {
      inputRef.current.value = "";
      setSelectedFile(null);
    }
  }

  const activeData = result || preview;
  const summary = activeData?.summary || null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Import Students"
        description="Upload .csv or .xlsx files (up to 5 MB and 5,000 rows). Existing journeys are always preserved."
        badge={<MonoTag variant="neutral">ADMIN ONLY</MonoTag>}
      />

      {/* Step 1: Upload & Dry-Run Check */}
      <section
        aria-label="Step 1 file upload and dry-run validation"
        className="rounded-panel border border-border bg-surface p-4 shadow-card sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-ink">
              Step 1: Upload &amp; Dry-Run Check
            </h2>
            <p className="mt-0.5 text-sm text-muted">
              Files are parsed in memory and validated before any student record is saved.
            </p>
          </div>
          <MonoTag variant="info">CSV / XLSX</MonoTag>
        </div>

        <div className="rounded-control border border-border bg-surface-subtle p-3 text-xs text-muted space-y-1.5">
          <p className="font-semibold text-ink">
            Accepted formats (merit list or standard 8-column roster):
          </p>
          <p className="font-mono text-[11px] leading-relaxed text-ink">
            Merit list: {MERIT_HEADERS.join(" · ")}
          </p>
          <p className="font-mono text-[11px] leading-relaxed text-muted">
            Standard: Student Name · CAP Admission Number · Course · Branch · Category · Admission Round · Mobile Number · Email ID
          </p>
        </div>

        <form onSubmit={handleDryRun} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="student-import-file" className="block text-xs font-medium text-ink">
              Admission spreadsheet (.csv or .xlsx)
            </label>
            <input
              ref={inputRef}
              id="student-import-file"
              type="file"
              accept=".csv,.xlsx"
              disabled={checking || confirming}
              onChange={handleFileChange}
              className="block w-full rounded-control border border-border-strong bg-surface px-3 py-2 text-sm text-ink file:mr-3 file:rounded-control file:border file:border-border-strong file:bg-surface-subtle file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-ink hover:file:bg-canvas disabled:opacity-60"
            />
            {selectedFile && (
              <p className="flex items-center gap-1.5 text-xs text-muted">
                <FileSpreadsheet size={14} strokeWidth={1.75} aria-hidden="true" />
                <span className="truncate font-medium text-ink">{selectedFile.name}</span>
                <span>({formatBytes(selectedFile.size)})</span>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="submit"
              variant="primary"
              loading={checking}
              disabled={!selectedFile || confirming}
            >
              <Upload size={16} strokeWidth={1.75} aria-hidden="true" />
              Run Dry Check
            </Button>

            {preview && !result && (
              <Button
                type="button"
                variant="secondary"
                disabled={!preview.canConfirm || checking || confirming}
                onClick={() => setConfirmOpen(true)}
              >
                <CheckCircle2 size={16} strokeWidth={1.75} aria-hidden="true" />
                Confirm Import
              </Button>
            )}
          </div>
        </form>

        {(localError || error) && (
          <Alert variant="error" title="Import check failed">
            {localError || error}
          </Alert>
        )}
      </section>

      {/* Result Banner */}
      {result && (
        <Alert variant="info" title="Import completed">
          Saved {result.summary.newCount} new student(s) and updated{" "}
          {result.summary.updatedCount} existing record(s). {result.summary.skippedCount}{" "}
          student(s) with existing journeys were skipped without changes.
        </Alert>
      )}

      {/* Summary KPIs */}
      {summary && (
        <section aria-label="Import summary counts" className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiTile
              label="NEW STUDENTS"
              value={summary.newCount}
              caption="Will be added"
              icon={UserPlus}
              tone="done"
            />
            <KpiTile
              label="UPDATED RECORDS"
              value={summary.updatedCount}
              caption="No journey started yet"
              icon={RefreshCw}
              tone="brand"
            />
            <KpiTile
              label="SKIPPED CONFLICTS"
              value={summary.skippedCount}
              caption="Journey already exists"
              icon={ShieldAlert}
              tone="current"
            />
            <KpiTile
              label="ROW ERRORS"
              value={summary.errorCount}
              caption={
                summary.errorCount > 0
                  ? `${summary.errorRows} row(s) need fixes`
                  : "Ready to confirm"
              }
              icon={AlertCircle}
              tone={summary.errorCount > 0 ? "danger" : "done"}
            />
          </div>

          {!result && summary.errorCount > 0 && (
            <Alert variant="error" title="Confirmation blocked">
              Fix all {summary.errorCount} validation error(s) in your spreadsheet and run the
              dry check again before importing.
            </Alert>
          )}

          {!result &&
            summary.errorCount === 0 &&
            summary.newCount === 0 &&
            summary.updatedCount === 0 && (
              <Alert variant="info" title="Nothing to import">
                All valid rows in this file already have admission journeys and were skipped.
              </Alert>
            )}
        </section>
      )}

      {/* Row-Level Errors & Conflicts */}
      {activeData && (
        <section
          aria-label="Row validation errors and conflicts"
          className="rounded-panel border border-border bg-surface p-4 shadow-card sm:p-6 space-y-4"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-ink">
                Validation Issues &amp; Conflicts ({combinedIssues.length})
              </h2>
              <p className="text-sm text-muted">
                Row numbers match your spreadsheet (row 1 is the header).
              </p>
            </div>
            <div className="w-full sm:w-56">
              <Select
                id="import-issue-filter"
                label="Filter issues"
                value={issueFilter}
                onChange={(e) => setIssueFilter(e.target.value)}
                options={[
                  { value: "ALL", label: "All issues" },
                  { value: "ERROR", label: "Validation errors only" },
                  { value: "CONFLICT", label: "Existing journey conflicts" },
                ]}
              />
            </div>
          </div>

          {filteredIssues.length === 0 ? (
            <p className="rounded-control border border-border bg-surface-subtle px-4 py-3 text-sm text-muted">
              No row-level errors or existing-journey conflicts found.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-control border border-border">
              <table className="min-w-full divide-y divide-border text-left text-sm">
                <thead className="bg-surface-subtle text-xs font-semibold uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-3 py-2.5">Row</th>
                    <th className="px-3 py-2.5">Type</th>
                    <th className="px-3 py-2.5">Field / Tracking ID</th>
                    <th className="px-3 py-2.5">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-surface">
                  {filteredIssues.slice(0, 200).map((issue, idx) => (
                    <tr key={`${issue.type}-${issue.rowNumber}-${idx}`}>
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs text-ink">
                        Row {issue.rowNumber}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        {issue.type === "ERROR" ? (
                          <StatusBadge variant="error" label="Error" />
                        ) : (
                          <StatusBadge variant="current" label="Skipped" />
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs text-ink">
                        {issue.context}
                      </td>
                      <td className="px-3 py-2.5 text-sm text-muted">{issue.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filteredIssues.length > 200 && (
                <p className="border-t border-border bg-surface-subtle px-3 py-2 text-xs text-muted">
                  Showing first 200 of {filteredIssues.length} issues.
                </p>
              )}
            </div>
          )}
        </section>
      )}

      {/* Step 2 Confirmation Dialog */}
      <ModalDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        disableClose={confirming}
        title="Confirm student import"
        subtitle="All changes apply together in a single database transaction."
      >
        <div className="space-y-4">
          {preview && (
            <div className="rounded-control border border-border bg-surface-subtle p-3.5 text-sm text-ink space-y-1.5">
              <p>
                <strong>{preview.summary.newCount}</strong> new student(s) will be added.
              </p>
              <p>
                <strong>{preview.summary.updatedCount}</strong> existing student(s) without a
                journey will be updated.
              </p>
              <p>
                <strong>{preview.summary.skippedCount}</strong> student(s) with existing
                journeys will be skipped cleanly.
              </p>
            </div>
          )}
          <p className="text-xs text-muted">
            The file will be re-validated and any student who started a journey after the
            dry run will be skipped automatically.
          </p>
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              disabled={confirming}
              onClick={() => setConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              loading={confirming}
              onClick={handleConfirmSubmit}
            >
              Confirm &amp; Import
            </Button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
