import { IconTile } from "./IconTile.jsx";
import { ProgressBar } from "./ProgressBar.jsx";

const ACCENT_BORDER = {
  brand: "border-l-4 border-l-bar-brand",
  done: "border-l-4 border-l-bar-done",
  current: "border-l-4 border-l-bar-current",
  danger: "border-l-4 border-l-bar-danger",
  locked: "border-l-4 border-l-bar-locked",
};

export function KpiTile({
  label,
  value,
  caption,
  icon,
  tone = "brand",
  accent,
  progress,
  noData = false,
}) {
  const displayValue = noData || value === undefined || value === null ? "—" : value;

  return (
    <div
      className={`flex flex-col justify-between rounded-panel border border-border bg-surface p-5 shadow-card ${
        accent ? ACCENT_BORDER[accent] || "" : ""
      }`}
    >
      <div className="flex items-start gap-3.5">
        {icon && <IconTile icon={icon} tone={noData ? "neutral" : tone} />}
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted">
            {label}
          </p>
          <p
            className={`mt-1.5 font-mono text-3xl font-medium tabular-nums leading-none ${
              noData ? "text-muted" : "text-ink"
            }`}
          >
            {displayValue}
          </p>
          {caption && (
            <p className="mt-2 text-xs text-muted leading-snug">{caption}</p>
          )}
        </div>
      </div>

      {typeof progress === "number" && (
        <div className="mt-4">
          <ProgressBar
            value={progress}
            status={tone === "neutral" ? "locked" : tone}
            label={`${label} progress`}
          />
        </div>
      )}
    </div>
  );
}
