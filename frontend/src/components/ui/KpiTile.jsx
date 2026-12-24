import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "../../hooks/useReducedMotion.js";
import { IconTile } from "./IconTile.jsx";
import { ProgressBar } from "./ProgressBar.jsx";

const ACCENT_BORDER = {
  brand: "border-l-4 border-l-bar-brand",
  done: "border-l-4 border-l-bar-done",
  current: "border-l-4 border-l-bar-current",
  danger: "border-l-4 border-l-bar-danger",
  locked: "border-l-4 border-l-bar-locked",
};

function parseNumericTarget(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const cleaned = value.replace(/,/g, "").trim();
    if (/^\d+$/.test(cleaned)) return Number(cleaned);
  }
  return null;
}

export function KpiTile({
  label,
  value,
  caption,
  icon,
  tone = "brand",
  accent,
  progress,
  noData = false,
  reducedMotionOverride = false,
}) {
  const osReduced = useReducedMotion();
  const isReduced = osReduced || reducedMotionOverride;
  const numericTarget = noData ? null : parseNumericTarget(value);

  const [displayCount, setDisplayCount] = useState(() =>
    numericTarget !== null && isReduced ? numericTarget : 0,
  );
  const displayCountRef = useRef(displayCount);
  displayCountRef.current = displayCount;

  useEffect(() => {
    if (numericTarget === null) return undefined;
    if (isReduced) {
      setDisplayCount(numericTarget);
      return undefined;
    }

    const fromValue = displayCountRef.current;
    if (fromValue === numericTarget) return undefined;

    let rafId = null;
    const duration = 600;
    const start = performance.now();

    function step(now) {
      const t = Math.min(1, (now - start) / duration);
      // Cubic ease-out matching --ease-out feel
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayCount(Math.round(fromValue + (numericTarget - fromValue) * eased));
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      }
    }

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [numericTarget, isReduced]);

  const renderedValue =
    noData || value === undefined || value === null
      ? "—"
      : numericTarget !== null
        ? displayCount.toLocaleString("en-IN")
        : value;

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
            {renderedValue}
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
            reducedMotionOverride={reducedMotionOverride}
          />
        </div>
      )}
    </div>
  );
}
