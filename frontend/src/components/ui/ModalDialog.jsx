import { X } from "lucide-react";
import { useEffect, useRef } from "react";

export function ModalDialog({
  open,
  onClose,
  title,
  subtitle = "",
  titleId = "modal-dialog-title",
  maxWidthClass = "max-w-md",
  disableClose = false,
  initialFocusRef = null,
  children,
}) {
  const dialogRef = useRef(null);
  const bodyRef = useRef(null);
  const previousActiveRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const disableCloseRef = useRef(disableClose);
  const initialFocusRefRef = useRef(initialFocusRef);

  onCloseRef.current = onClose;
  disableCloseRef.current = disableClose;
  initialFocusRefRef.current = initialFocusRef;

  useEffect(() => {
    if (!open) return undefined;
    previousActiveRef.current = document.activeElement;

    const raf = requestAnimationFrame(() => {
      const explicitTarget = initialFocusRefRef.current?.current;
      if (explicitTarget) {
        explicitTarget.focus();
      } else {
        // Focus the first form control in the modal body before falling back to buttons
        // so the header Close (X) button is never focused ahead of form inputs.
        const firstField = bodyRef.current?.querySelector(
          'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled])',
        );
        const firstBodyAction =
          firstField ||
          bodyRef.current?.querySelector(
            'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
          ) ||
          dialogRef.current?.querySelector(
            'button:not([disabled]), [tabindex]:not([tabindex="-1"])',
          );
        firstBodyAction?.focus();
      }
    });

    function handleKeyDown(event) {
      if (event.key === "Escape" && !disableCloseRef.current) {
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      <div
        className="fixed inset-0 bg-chrome-950/55 transition-opacity duration-150"
        aria-hidden="true"
        onClick={() => {
          if (!disableClose) onClose();
        }}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`relative z-10 flex max-h-[calc(100vh-1.5rem)] w-full ${maxWidthClass} flex-col overflow-hidden rounded-panel border border-border bg-surface shadow-float reveal`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-lg font-semibold text-ink break-words">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-sm text-muted break-words">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            disabled={disableClose}
            onClick={onClose}
            aria-label="Close dialog"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-control text-muted hover:bg-surface-subtle hover:text-ink transition-colors duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div ref={bodyRef} className="flex-1 overflow-y-auto p-4 sm:p-6">
          {children}
        </div>
      </div>
    </div>
  );
}
