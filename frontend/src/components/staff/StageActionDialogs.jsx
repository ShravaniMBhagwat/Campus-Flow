import { AlertTriangle, CheckCircle2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "../ui/Button.jsx";
import { IconTile } from "../ui/IconTile.jsx";
import { TrackingId } from "../ui/TrackingId.jsx";
import { formatDepartmentLabel } from "../../lib/staffFormatters.js";

function formatLockedStageList(stageNumbers) {
  if (!stageNumbers || stageNumbers.length === 0) return "";
  if (stageNumbers.length === 1) {
    return `This will lock 1 later stage: ${stageNumbers[0]}.`;
  }
  const head = stageNumbers.slice(0, -1).join(", ");
  const tail = stageNumbers[stageNumbers.length - 1];
  return `This will lock ${stageNumbers.length} later stages: ${head} and ${tail}.`;
}

function ModalDialogShell({
  open,
  onClose,
  titleId,
  initialFocusRef,
  children,
}) {
  const dialogRef = useRef(null);
  const previousActiveRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const initialFocusRefRef = useRef(initialFocusRef);

  onCloseRef.current = onClose;
  initialFocusRefRef.current = initialFocusRef;

  useEffect(() => {
    if (!open) return undefined;
    previousActiveRef.current = document.activeElement;

    const raf = requestAnimationFrame(() => {
      const explicitTarget = initialFocusRefRef.current?.current;
      if (explicitTarget) {
        explicitTarget.focus();
      } else {
        const firstField = dialogRef.current?.querySelector(
          'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled])',
        );
        const first =
          firstField ||
          dialogRef.current?.querySelector(
            'button:not([disabled]), [tabindex]:not([tabindex="-1"])',
          );
        first?.focus();
      }
    });

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current?.();
        return;
      }

      if (event.key === "Tab" && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", handleKeyDown);
      if (
        previousActiveRef.current &&
        previousActiveRef.current.isConnected !== false &&
        typeof previousActiveRef.current.focus === "function"
      ) {
        previousActiveRef.current.focus();
      }
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-chrome-950/55 transition-opacity duration-150"
        aria-hidden="true"
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 w-full max-w-md rounded-panel border border-border bg-surface p-6 shadow-float reveal"
      >
        {children}
      </div>
    </div>
  );
}

export function ConfirmCompleteDialog({
  open,
  student,
  stage,
  submitting = false,
  errorMessage = "",
  onCancel,
  onConfirm,
}) {
  const [referenceNumber, setReferenceNumber] = useState("");
  const [refError, setRefError] = useState("");
  const confirmBtnRef = useRef(null);
  const referenceInputRef = useRef(null);
  const requiresRef = Boolean(stage?.requiresReference);
  const stageNumber = stage?.order ?? stage?.id;

  useEffect(() => {
    if (open) {
      setReferenceNumber("");
      setRefError("");
    }
  }, [open, student?.id, stageNumber]);

  if (!open || !student || !stage) return null;

  function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    let trimmedRef;
    if (requiresRef) {
      trimmedRef = referenceNumber.trim();
      if (trimmedRef.length < 3 || trimmedRef.length > 40) {
        setRefError("Enter 3 to 40 characters for the reference number.");
        referenceInputRef.current?.focus();
        return;
      }
      if (!/^[A-Za-z0-9/._-]+$/.test(trimmedRef)) {
        setRefError("Use only letters, digits, /, ., _, or -.");
        referenceInputRef.current?.focus();
        return;
      }
    }

    onConfirm(student.id, trimmedRef);
  }

  return (
    <ModalDialogShell
      open={open}
      onClose={() => {
        if (!submitting) onCancel();
      }}
      titleId="confirm-complete-title"
      initialFocusRef={requiresRef ? referenceInputRef : confirmBtnRef}
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <IconTile icon={CheckCircle2} tone="done" />
            <div>
              <h2
                id="confirm-complete-title"
                className="text-lg font-semibold text-ink"
              >
                Mark stage complete
              </h2>
              <p className="mt-0.5 text-sm text-muted">
                Confirm completion to advance the student to the next stage.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            aria-label="Close dialog"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-control text-muted hover:bg-surface-subtle hover:text-ink transition-colors duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="rounded-control border border-border bg-surface-subtle p-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-ink">
              {student.name}
            </span>
            {student.capNumber && (
              <span className="font-mono text-xs text-muted">
                {student.capNumber}
              </span>
            )}
          </div>
          <p className="text-xs text-muted">
            {student.course}, {formatDepartmentLabel(student.departmentName)}
            {student.category ? ` · ${student.category}` : ""}
          </p>
          <div className="pt-1">
            <TrackingId value={student.trackingId} />
          </div>
          <p className="border-t border-border pt-2 font-mono text-xs font-medium text-ink">
            Step {stageNumber}: {stage.fullName || stage.name}
          </p>
        </div>

        {requiresRef && (
          <div className="space-y-1.5">
            <label
              htmlFor="stage-reference-input"
              className="block text-sm font-medium text-ink"
            >
              {stage.referenceLabel || "Reference number"}
            </label>
            <input
              id="stage-reference-input"
              ref={referenceInputRef}
              type="text"
              maxLength={40}
              value={referenceNumber}
              disabled={submitting}
              onChange={(e) => {
                setReferenceNumber(e.target.value);
                if (refError) setRefError("");
              }}
              aria-invalid={refError ? "true" : undefined}
              aria-describedby="stage-reference-help"
              placeholder="Enter receipt or confirmation number"
              className={`block w-full min-h-[44px] rounded-control border bg-surface px-3.5 text-base text-ink font-mono placeholder:font-sans placeholder:text-muted transition-colors duration-150 ${
                refError
                  ? "border-bar-danger focus:outline-bar-danger"
                  : "border-border-strong focus:border-brand"
              }`}
            />
            <p
              id="stage-reference-help"
              className={`text-xs ${refError ? "font-medium text-danger" : "text-muted"}`}
            >
              {refError ||
                "Required (3–40 characters: letters, digits, /, ., _, or -)."}
            </p>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="rounded-control border border-danger/25 bg-danger-bg px-3.5 py-2.5 text-xs font-medium text-danger"
          >
            {errorMessage}
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-2.5 pt-1">
          <Button
            type="button"
            variant="secondary"
            disabled={submitting}
            onClick={onCancel}
          >
            Cancel
          </Button>
          <Button
            ref={confirmBtnRef}
            type="submit"
            variant="primary"
            loading={submitting}
          >
            Confirm completion
          </Button>
        </div>
      </form>
    </ModalDialogShell>
  );
}

export function CorrectStatusDialog({
  open,
  student,
  stage,
  lockedLaterStages = [],
  submitting = false,
  errorMessage = "",
  onCancel,
  onConfirm,
}) {
  const [reason, setReason] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const textareaRef = useRef(null);
  const stageNumber = stage?.order ?? stage?.id;

  useEffect(() => {
    if (open) {
      setReason("");
      setErrorMsg("");
    }
  }, [open, student?.id, stageNumber]);

  if (!open || !student || !stage) return null;

  const trimmedLen = reason.trim().length;
  const lockSentence =
    lockedLaterStages.length > 0
      ? formatLockedStageList(lockedLaterStages)
      : "No later stages are completed yet; only this stage returns to Waiting.";

  function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    if (trimmedLen < 10) {
      setErrorMsg(
        "Enter a clear correction reason of at least 10 characters.",
      );
      textareaRef.current?.focus();
      return;
    }
    if (trimmedLen > 500) {
      setErrorMsg("Correction reason must be 500 characters or fewer.");
      textareaRef.current?.focus();
      return;
    }
    onConfirm(student.id, reason.trim());
  }

  return (
    <ModalDialogShell
      open={open}
      onClose={() => {
        if (!submitting) onCancel();
      }}
      titleId="correct-status-title"
      initialFocusRef={textareaRef}
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <IconTile icon={AlertTriangle} tone="danger" />
            <div>
              <h2
                id="correct-status-title"
                className="text-lg font-semibold text-ink"
              >
                Correct status for Step {stageNumber}
              </h2>
              <p className="mt-0.5 text-sm text-muted">
                Reopen this stage for{" "}
                <span className="font-medium text-ink">{student.name}</span> (
                <span className="font-mono text-xs">{student.trackingId}</span>).
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            aria-label="Close dialog"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-control text-muted hover:bg-surface-subtle hover:text-ink transition-colors duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="rounded-control border border-danger/25 bg-danger-bg px-3.5 py-2.5 text-xs font-medium text-danger space-y-1">
          <p>
            Reopening Step {stageNumber} returns the student to Waiting, locks any
            later stages already completed, and keeps original audit entries.
          </p>
          <p className="font-mono">{lockSentence}</p>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="correction-reason-input"
            className="block text-sm font-medium text-ink"
          >
            Correction reason (required)
          </label>
          <textarea
            id="correction-reason-input"
            ref={textareaRef}
            rows={3}
            maxLength={500}
            disabled={submitting}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              const nextLen = e.target.value.trim().length;
              if (errorMsg && nextLen >= 10 && nextLen <= 500) {
                setErrorMsg("");
              }
            }}
            aria-invalid={errorMsg ? "true" : undefined}
            aria-describedby="correction-reason-help"
            placeholder="Explain why this stage confirmation is being reverted..."
            className={`block w-full rounded-control border bg-surface px-3.5 py-2.5 text-base text-ink placeholder:text-muted transition-colors duration-150 ${
              errorMsg
                ? "border-bar-danger focus:outline-bar-danger"
                : "border-border-strong focus:border-brand"
            }`}
          />
          <div
            id="correction-reason-help"
            className="flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <span className={errorMsg ? "font-medium text-danger" : "text-muted"}>
              {errorMsg || "10 to 500 characters required for the audit log."}
            </span>
            <span className="font-mono tabular-nums text-muted">
              {trimmedLen} / 500
            </span>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-control border border-danger/25 bg-danger-bg px-3.5 py-2.5 text-xs font-medium text-danger"
          >
            {errorMessage}
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-2.5 pt-1">
          <Button
            type="button"
            variant="secondary"
            disabled={submitting}
            onClick={onCancel}
          >
            Cancel
          </Button>
          <Button type="submit" variant="danger" loading={submitting}>
            Confirm correction
          </Button>
        </div>
      </form>
    </ModalDialogShell>
  );
}
