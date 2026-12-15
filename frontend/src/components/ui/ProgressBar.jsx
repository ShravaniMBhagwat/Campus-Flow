import { useEffect, useState } from "react";
import { useReducedMotion } from "../../hooks/useReducedMotion.js";

const BAR_COLORS = {
  done: "bg-bar-done",
  current: "bg-bar-current",
  danger: "bg-bar-danger",
  brand: "bg-bar-brand",
  locked: "bg-bar-locked",
};

export function ProgressBar({
  value = 0,
  max = 100,
  status = "brand",
  label,
  showValue = false,
  className = "",
  reducedMotionOverride = false,
}) {
  const osReduced = useReducedMotion();
  const isReduced = osReduced || reducedMotionOverride;
  const safeMax = max > 0 ? max : 100;
  const percent = Math.min(100, Math.max(0, Math.round((value / safeMax) * 100)));

  const [mounted, setMounted] = useState(isReduced);

  useEffect(() => {
    if (isReduced) {
      setMounted(true);
      return undefined;
    }
    const raf = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(raf);
  }, [isReduced]);

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div
        role="progressbar"
        aria-label={label || "Progress"}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 flex-1 overflow-hidden rounded-full bg-locked-bg"
      >
        <div
          className={`h-full rounded-full transition-[width] duration-300 ease-[var(--ease-out)] ${
            BAR_COLORS[status] || BAR_COLORS.brand
          }`}
          style={{ width: `${mounted ? percent : 0}%` }}
        />
      </div>
      {showValue && (
        <span className="font-mono text-xs font-medium tabular-nums text-muted">
          {percent}%
        </span>
      )}
    </div>
  );
}
