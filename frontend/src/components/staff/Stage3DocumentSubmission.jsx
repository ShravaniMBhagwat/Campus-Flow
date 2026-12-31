import { Check, Lock, Printer, Send } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Alert } from "../ui/Alert.jsx";
import { Button } from "../ui/Button.jsx";
import { ModalDialog } from "../ui/ModalDialog.jsx";
import { MonoTag } from "../ui/MonoTag.jsx";
import { Select } from "../ui/Select.jsx";
import { formatDepartmentLabel, formatIstDateTime } from "../../lib/staffFormatters.js";

function formatSubmissionStatusLabel(item) {
  if (!item.submitted) return "Not Submitted";
  if (item.copyType === "ORIGINAL") return "Yes — Original";
  if (item.copyType === "XEROX") return "Yes — Xerox";
  return "Yes";
}

function ReceiptContent({ submission, compact = false }) {
  const submittedLabel = formatIstDateTime(submission.submittedAt);

  return (
    <div
      className={
        compact
          ? "rounded-control border border-border bg-surface p-4 text-xs text-ink space-y-3"
          : "mx-auto max-w-3xl border border-gray-300 bg-white p-6 text-xs text-black space-y-4"
      }
    >
      <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/kkw-logo.png"
            alt="KKW Admission Portal logo"
            className={compact ? "h-10 w-10 shrink-0 object-contain" : "h-12 w-12 shrink-0 object-contain"}
          />
          <div className="min-w-0">
            <p className="font-semibold text-sm leading-tight">
              KKW Admission Portal
            </p>
            <p className="text-[11px] text-muted print:text-gray-600">
              Document Submission Receipt
            </p>
          </div>
        </div>
        <div className="text-right font-mono text-[11px] text-muted print:text-gray-700 shrink-0">
          <div>STEP 3 · LOCKED</div>
        </div>
      </div>

      <dl className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2 print:grid-cols-2">
        <div>
          <dt className="font-mono text-[10px] uppercase tracking-wider text-muted print:text-gray-600">
            Candidate Name
          </dt>
          <dd className="font-semibold text-ink print:text-black">
            {submission.candidateName || "—"}
          </dd>
        </div>
        <div>
          <dt className="font-mono text-[10px] uppercase tracking-wider text-muted print:text-gray-600">
            Application ID
          </dt>
          <dd className="font-mono font-semibold text-ink print:text-black">
            {submission.applicationId || "—"}
          </dd>
        </div>
        <div>
          <dt className="font-mono text-[10px] uppercase tracking-wider text-muted print:text-gray-600">
            Department
          </dt>
          <dd className="font-medium text-ink print:text-black">
            {formatDepartmentLabel(submission.departmentName)}
          </dd>
        </div>
        <div>
          <dt className="font-mono text-[10px] uppercase tracking-wider text-muted print:text-gray-600">
            Admission Category
          </dt>
          <dd className="font-medium text-ink print:text-black">
            {submission.categoryName || "—"}
          </dd>
        </div>
        <div>
          <dt className="font-mono text-[10px] uppercase tracking-wider text-muted print:text-gray-600">
            Date &amp; Time
          </dt>
          <dd className="font-mono text-ink print:text-black">
            {submittedLabel}
          </dd>
        </div>
        <div>
          <dt className="font-mono text-[10px] uppercase tracking-wider text-muted print:text-gray-600">
            Verified By Staff
          </dt>
          <dd className="font-medium text-ink print:text-black">
            {submission.submittedByName || "—"}
          </dd>
        </div>
      </dl>

      <div className="overflow-x-auto rounded-control border border-border print:border-gray-300">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-border bg-surface-subtle print:border-gray-300 print:bg-gray-100">
              <th className="px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wider text-muted print:text-gray-700 w-9">
                #
              </th>
              <th className="px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wider text-muted print:text-gray-700">
                Document Name
              </th>
              <th className="px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wider text-muted print:text-gray-700 w-32 text-right">
                Status
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border print:divide-gray-200">
            {(submission.items || []).map((item, index) => (
              <tr key={item.documentId || `${item.sortOrder}-${index}`}>
                <td className="px-2.5 py-1.5 font-mono tabular-nums text-muted print:text-gray-700">
                  {index + 1}
                </td>
                <td className="px-2.5 py-1.5 font-medium text-ink print:text-black">
                  {item.documentName}
                </td>
                <td className="px-2.5 py-1.5 text-right font-mono text-[11px] text-ink print:text-black whitespace-nowrap">
                  {formatSubmissionStatusLabel(item)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 print:border-gray-300">
        <span className="font-semibold text-ink print:text-black">
          Total Documents Submitted: {submission.submittedCount} / {submission.totalCount}
        </span>
        {!compact && (
          <span className="text-[11px] text-gray-600">
            Staff Signature: ________________________
          </span>
        )}
      </div>
    </div>
  );
}

export function Stage3DocumentSubmission({
  student,
  items = [],
  categories = [],
  submission = null,
  submitting = false,
  onFinalSubmit,
}) {
  const normalizedCategories = useMemo(
    () =>
      categories.map((cat) =>
        typeof cat === "string"
          ? { value: cat, label: cat }
          : { value: String(cat.id), label: cat.name },
      ),
    [categories],
  );

  const defaultCategoryId = useMemo(() => {
    if (!student?.category) return "";
    const match = normalizedCategories.find(
      (c) => c.label === student.category || c.value === String(student.category),
    );
    return match ? match.value : "";
  }, [student?.category, normalizedCategories]);

  const [selectedCategoryId, setSelectedCategoryId] = useState(defaultCategoryId);
  const [docSelections, setDocSelections] = useState({});
  const [formError, setFormError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const lastStudentKeyRef = useRef(null);

  // Reset form state only when switching to a different student, so background polling
  // never discards in-progress Yes/No or Original/Xerox selections.
  useEffect(() => {
    const nextKey = student?.trackingId || null;
    if (lastStudentKeyRef.current !== nextKey) {
      lastStudentKeyRef.current = nextKey;
      setSelectedCategoryId(defaultCategoryId);
      const initial = {};
      for (const item of items) {
        if (item.id) {
          initial[item.id] = { submitted: false, copyType: null };
        }
      }
      setDocSelections(initial);
      setFormError("");
      setConfirmOpen(false);
    }
  }, [student?.trackingId, defaultCategoryId, items]);

  // If items arrive slightly later for the same student, fill missing entries without overwriting edits.
  useEffect(() => {
    setDocSelections((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const item of items) {
        if (item.id && !next[item.id]) {
          next[item.id] = { submitted: false, copyType: null };
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [items]);

  // Sync default category if student has none selected locally yet and categories finish loading.
  useEffect(() => {
    if (!selectedCategoryId && defaultCategoryId) {
      setSelectedCategoryId(defaultCategoryId);
    }
  }, [selectedCategoryId, defaultCategoryId]);

  if (!student) return null;

  if (submission) {
    return (
      <section aria-label="Document submission receipt" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-wider text-muted">
              <Lock size={13} strokeWidth={1.75} aria-hidden="true" />
              <span>Document submission (locked)</span>
            </h3>
            <MonoTag variant="live">FINALIZED</MonoTag>
          </div>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => window.print()}
          >
            <Printer size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Print receipt</span>
          </Button>
        </div>

        <ReceiptContent submission={submission} compact />

        {typeof document !== "undefined" &&
          createPortal(
            <div
              id="print-receipt-root"
              className="hidden print:block bg-white text-black p-6"
            >
              <ReceiptContent submission={submission} compact={false} />
            </div>,
            document.body,
          )}
      </section>
    );
  }

  const totalSubmitted = items.reduce(
    (sum, item) => sum + (docSelections[item.id]?.submitted ? 1 : 0),
    0,
  );
  const totalOriginal = items.reduce(
    (sum, item) =>
      sum +
      (docSelections[item.id]?.submitted &&
      docSelections[item.id]?.copyType === "ORIGINAL"
        ? 1
        : 0),
    0,
  );
  const totalXerox = items.reduce(
    (sum, item) =>
      sum +
      (docSelections[item.id]?.submitted &&
      docSelections[item.id]?.copyType === "XEROX"
        ? 1
        : 0),
    0,
  );

  function setDocumentSubmitted(docId, submitted) {
    setFormError("");
    setDocSelections((prev) => ({
      ...prev,
      [docId]: {
        submitted,
        copyType: submitted ? prev[docId]?.copyType || null : null,
      },
    }));
  }

  function setDocumentCopyType(docId, copyType) {
    setFormError("");
    setDocSelections((prev) => ({
      ...prev,
      [docId]: {
        submitted: true,
        copyType,
      },
    }));
  }

  function validateForm() {
    if (!selectedCategoryId) {
      return "Select an Admission Category before final submission.";
    }
    if (items.length === 0) {
      return "No active admission documents are configured.";
    }
    for (const item of items) {
      const sel = docSelections[item.id];
      if (sel?.submitted && sel.copyType !== "ORIGINAL" && sel.copyType !== "XEROX") {
        return `Select Original or Xerox for "${item.name}".`;
      }
    }
    return "";
  }

  function handleOpenConfirm() {
    const err = validateForm();
    if (err) {
      setFormError(err);
      return;
    }
    setFormError("");
    setConfirmOpen(true);
  }

  async function handleConfirmSubmit() {
    const err = validateForm();
    if (err) {
      setFormError(err);
      setConfirmOpen(false);
      return;
    }

    const payloadItems = items.map((item) => {
      const sel = docSelections[item.id] || { submitted: false, copyType: null };
      return {
        documentId: item.id,
        submitted: Boolean(sel.submitted),
        copyType: sel.submitted ? sel.copyType : null,
      };
    });

    const res = await onFinalSubmit?.({
      trackingId: student.trackingId,
      categoryId: Number(selectedCategoryId),
      items: payloadItems,
    });

    if (res?.ok) {
      setConfirmOpen(false);
      setFormError("");
      return;
    }

    setConfirmOpen(false);
    if (res?.message) {
      setFormError(res.message);
    }
  }

  const selectedCategoryLabel =
    normalizedCategories.find((c) => c.value === selectedCategoryId)?.label ||
    student.category ||
    "—";

  return (
    <section
      aria-label="Document submission form"
      className="rounded-control border border-border bg-surface p-4 space-y-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-ink">
            Document Submission Form
          </h3>
          <p className="text-xs text-muted">
            Mark each active document Yes/No and Original/Xerox, then submit once to lock.
          </p>
        </div>
        <MonoTag variant="info">STEP 3 FORM</MonoTag>
      </div>

      {/* Read-only identity + Admission Category */}
      <div className="grid grid-cols-1 gap-2.5 rounded-control border border-border bg-surface-subtle p-3 text-xs sm:grid-cols-2">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted block">
            Candidate Name
          </span>
          <span className="mt-0.5 block font-semibold text-ink">
            {student.name}
          </span>
        </div>
        <div>
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted block">
            Application ID
          </span>
          <span className="mt-0.5 block font-mono font-semibold text-ink">
            {student.capNumber}
          </span>
        </div>
        <div className="sm:col-span-2">
          <label
            htmlFor="stage3-doc-category"
            className="font-mono text-[10px] uppercase tracking-wider text-muted block mb-1"
          >
            Admission Category
          </label>
          <Select
            id="stage3-doc-category"
            value={selectedCategoryId}
            disabled={submitting || normalizedCategories.length === 0}
            onChange={(e) => {
              setFormError("");
              setSelectedCategoryId(e.target.value);
            }}
            options={[
              ...(!selectedCategoryId
                ? [{ value: "", label: "Select Admission Category..." }]
                : []),
              ...normalizedCategories,
            ]}
          />
        </div>
      </div>

      {/* Active admission documents list */}
      {items.length === 0 ? (
        <p className="rounded-control border border-border bg-surface-subtle px-3.5 py-3 text-xs text-muted">
          No active admission documents found.
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-control border border-border bg-surface">
          {items.map((item, idx) => {
            const state = docSelections[item.id] || {
              submitted: false,
              copyType: null,
            };
            return (
              <li
                key={item.id || item.name}
                className="px-3 py-2.5 text-xs space-y-2"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11px] tabular-nums text-muted">
                        {idx + 1}.
                      </span>
                      <span className="font-medium text-ink">{item.name}</span>
                      {item.isConditional && (
                        <MonoTag variant="neutral">IF APPLICABLE</MonoTag>
                      )}
                    </div>
                    {item.note && (
                      <p className="mt-0.5 text-[11px] text-muted">{item.note}</p>
                    )}
                  </div>

                  {/* Yes / No segmented control */}
                  <div
                    role="group"
                    aria-label={`${item.name} submitted`}
                    className="inline-flex shrink-0 rounded-control border border-border bg-surface-subtle p-0.5"
                  >
                    <button
                      type="button"
                      disabled={submitting}
                      aria-pressed={state.submitted}
                      onClick={() => setDocumentSubmitted(item.id, true)}
                      className={`min-h-[32px] rounded px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                        state.submitted
                          ? "bg-brand text-white"
                          : "text-muted hover:text-ink"
                      }`}
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      aria-pressed={!state.submitted}
                      onClick={() => setDocumentSubmitted(item.id, false)}
                      className={`min-h-[32px] rounded px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                        !state.submitted
                          ? "bg-surface text-ink shadow-xs border border-border"
                          : "text-muted hover:text-ink"
                      }`}
                    >
                      No
                    </button>
                  </div>
                </div>

                {state.submitted && (
                  <div className="flex flex-wrap items-center justify-end gap-2 pt-0.5">
                    <span className="text-[11px] text-muted">Copy type:</span>
                    <div
                      role="group"
                      aria-label={`${item.name} copy type`}
                      className="inline-flex rounded-control border border-border bg-surface-subtle p-0.5"
                    >
                      <button
                        type="button"
                        disabled={submitting}
                        aria-pressed={state.copyType === "ORIGINAL"}
                        onClick={() => setDocumentCopyType(item.id, "ORIGINAL")}
                        className={`min-h-[30px] rounded px-2.5 text-[11px] font-medium transition-colors cursor-pointer ${
                          state.copyType === "ORIGINAL"
                            ? "bg-chrome-950 text-on-chrome"
                            : "text-muted hover:text-ink"
                        }`}
                      >
                        Original
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        aria-pressed={state.copyType === "XEROX"}
                        onClick={() => setDocumentCopyType(item.id, "XEROX")}
                        className={`min-h-[30px] rounded px-2.5 text-[11px] font-medium transition-colors cursor-pointer ${
                          state.copyType === "XEROX"
                            ? "bg-chrome-950 text-on-chrome"
                            : "text-muted hover:text-ink"
                        }`}
                      >
                        Xerox
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* Automatic live total + Final Submission */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-border bg-surface-subtle px-3 py-2.5 text-xs">
        <div>
          <span className="font-semibold text-ink">
            Total submitted: {totalSubmitted} / {items.length}
          </span>
          {totalSubmitted > 0 && (
            <span className="ml-2 font-mono text-[11px] text-muted">
              ({totalOriginal} Original · {totalXerox} Xerox)
            </span>
          )}
        </div>
        <Button
          type="button"
          variant="primary"
          size="sm"
          disabled={submitting || items.length === 0}
          onClick={handleOpenConfirm}
        >
          <Send size={14} strokeWidth={1.75} aria-hidden="true" />
          <span>Final Submission</span>
        </Button>
      </div>

      {formError && (
        <Alert variant="error" title="Check document submission">
          {formError}
        </Alert>
      )}

      <ModalDialog
        open={confirmOpen}
        onClose={() => {
          if (!submitting) setConfirmOpen(false);
        }}
        title="Confirm Final Document Submission"
      >
        <div className="space-y-4 text-sm text-ink">
          <p className="text-xs text-muted">
            Once submitted, these document records are locked and cannot be modified.
          </p>
          <dl className="grid grid-cols-1 gap-2 rounded-control border border-border bg-surface-subtle p-3 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Candidate Name</dt>
              <dd className="font-semibold text-right">{student.name}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Application ID</dt>
              <dd className="font-mono font-semibold">{student.capNumber}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Admission Category</dt>
              <dd className="font-medium">{selectedCategoryLabel}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Total Submitted</dt>
              <dd className="font-semibold">
                {totalSubmitted} / {items.length} ({totalOriginal} Original, {totalXerox} Xerox)
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={submitting}
              onClick={() => setConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              loading={submitting}
              onClick={handleConfirmSubmit}
            >
              <Check size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>Confirm Final Submission</span>
            </Button>
          </div>
        </div>
      </ModalDialog>
    </section>
  );
}
