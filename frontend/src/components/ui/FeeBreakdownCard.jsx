import { Receipt } from "lucide-react";
import { MonoTag } from "./MonoTag.jsx";

function formatInr(amount) {
  if (amount === null || amount === undefined || !Number.isFinite(Number(amount))) {
    return "—";
  }
  return `₹${Number(amount).toLocaleString("en-IN")}`;
}

/**
 * Display-only fee breakdown card (A.Y. 2025-26). Never computes totals on the client
 * when unselected and never presents payment buttons.
 */
export function FeeBreakdownCard({
  feeSummary,
  title = "Fee details",
  compact = false,
}) {
  const year = feeSummary?.academicYear || "A.Y. 2025-26";
  const insurance = feeSummary?.insuranceFee ?? 237;
  const selected = Boolean(feeSummary?.selected);

  return (
    <div
      className={`rounded-control border border-border bg-surface ${
        compact ? "p-3.5 space-y-2.5" : "p-4 space-y-3"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
          <Receipt size={14} strokeWidth={1.75} className="text-brand shrink-0" aria-hidden="true" />
          <span>{title}</span>
        </div>
        <MonoTag variant="neutral">{year}</MonoTag>
      </div>

      {!selected ? (
        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted">Fee category</span>
            <span className="font-medium text-ink">To be confirmed</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted">Mediclaim &amp; accident insurance</span>
            <span className="font-mono tabular-nums text-ink">{formatInr(insurance)}</span>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-border pt-2 font-semibold text-ink">
            <span>Amount to pay</span>
            <span>To be confirmed</span>
          </div>
          <p className="text-[11px] text-muted leading-relaxed">
            Your Fee Category and fee breakdown will be finalized by staff at Step 7 (Fees Payment). Display only.
          </p>
        </div>
      ) : (
        <div className="space-y-2 text-xs">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-muted">Fee category</span>
            <span className="font-semibold text-ink">{feeSummary.name}</span>
          </div>
          {feeSummary.note && (
            <p className="rounded-tag border border-border bg-surface-subtle px-2.5 py-1.5 text-[11px] text-muted">
              Note: {feeSummary.note}
            </p>
          )}
          <dl className="divide-y divide-border rounded-control border border-border bg-surface-subtle">
            <div className="flex items-center justify-between gap-2 px-3 py-1.5">
              <dt className="text-muted">Tuition fee</dt>
              <dd className="font-mono tabular-nums text-ink">{formatInr(feeSummary.tuitionFee)}</dd>
            </div>
            <div className="flex items-center justify-between gap-2 px-3 py-1.5">
              <dt className="text-muted">Development fee</dt>
              <dd className="font-mono tabular-nums text-ink">{formatInr(feeSummary.developmentFee)}</dd>
            </div>
            <div className="flex items-center justify-between gap-2 px-3 py-1.5">
              <dt className="text-muted">Other fee</dt>
              <dd className="font-mono tabular-nums text-ink">{formatInr(feeSummary.otherFee)}</dd>
            </div>
            <div className="flex items-center justify-between gap-2 px-3 py-1.5">
              <dt className="text-muted">Mediclaim &amp; accident insurance</dt>
              <dd className="font-mono tabular-nums text-ink">{formatInr(insurance)}</dd>
            </div>
            <div className="flex items-center justify-between gap-2 bg-surface px-3 py-2 font-semibold text-ink">
              <dt>Amount to pay</dt>
              <dd className="font-mono text-sm tabular-nums text-ink">{formatInr(feeSummary.totalPayable)}</dd>
            </div>
          </dl>
          <p className="text-[11px] text-muted">
            Includes {formatInr(insurance)} mediclaim &amp; accident insurance. Display only; no online payment here.
          </p>
        </div>
      )}
    </div>
  );
}
