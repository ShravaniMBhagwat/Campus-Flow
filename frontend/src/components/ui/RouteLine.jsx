import { useEffect, useState } from "react";
import { useReducedMotion } from "../../hooks/useReducedMotion.js";

export function RouteLine({
  stops = [],
  orientation = "vertical",
  theme = "light",
  stagger = false,
  animateDraw = false,
  ariaLabel = "Admission route stages",
  reducedMotionOverride = false,
}) {
  const isDark = theme === "dark";
  const osReduced = useReducedMotion();
  const isReduced = osReduced || reducedMotionOverride;
  const [drawn, setDrawn] = useState(!animateDraw || isReduced);

  useEffect(() => {
    if (!animateDraw || isReduced) {
      setDrawn(true);
      return undefined;
    }
    setDrawn(false);
    const raf = requestAnimationFrame(() => setDrawn(true));
    return () => cancelAnimationFrame(raf);
  }, [animateDraw, isReduced]);

  if (orientation === "horizontal") {
    return (
      <div className="overflow-x-auto pb-2">
        <ol
          aria-label={ariaLabel}
          className="relative flex min-w-[920px] items-stretch justify-between gap-1 pt-2"
        >
          <div
            aria-hidden="true"
            style={{
              transformOrigin: "left center",
              transform: drawn ? "scaleX(1)" : "scaleX(0)",
            }}
            className={`absolute left-5 right-5 top-[15px] h-[2px] transition-transform duration-300 ease-[var(--ease-out)] ${
              isDark ? "bg-chrome-700" : "bg-border"
            }`}
          />

          {stops.map((stop, idx) => {
            const isDone = stop.status === "done";
            const isCurrent = stop.status === "current";
            const code = stop.code || String(idx + 1).padStart(2, "0");

            return (
              <li
                key={stop.id ?? code}
                style={
                  stagger && !isReduced
                    ? { animationDelay: `${idx * 45}ms` }
                    : undefined
                }
                className={`relative flex w-[100px] shrink-0 flex-col items-center text-center ${
                  stagger && !isReduced ? "animate-stop-pop" : ""
                }`}
              >
                <span className="relative z-10 flex h-4 w-4 items-center justify-center">
                  {isCurrent && (
                    <span
                      aria-hidden="true"
                      className="animate-signal-ring absolute inset-0 rounded-full bg-signal"
                    />
                  )}
                  <span
                    aria-hidden="true"
                    className={`relative flex h-4 w-4 items-center justify-center rounded-full border-2 ${
                      isDone
                        ? "border-bar-done bg-bar-done"
                        : isCurrent
                          ? "border-signal bg-surface"
                          : isDark
                            ? "border-chrome-outline bg-chrome-950"
                            : "border-bar-locked bg-surface"
                    }`}
                  >
                    {isCurrent && (
                      <span className="h-1.5 w-1.5 rounded-full bg-signal" />
                    )}
                  </span>
                </span>

                <span className="mt-2.5 font-mono text-[11px] font-medium tabular-nums text-muted">
                  {code}
                </span>
                <span className="mt-0.5 text-xs font-medium text-ink leading-snug">
                  {stop.label}
                </span>
                {stop.count !== undefined && (
                  <span className="mt-auto pt-2">
                    <span className="inline-block rounded-tag border border-border bg-surface-subtle px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-muted">
                      {stop.count}
                    </span>
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  return (
    <div className="relative pl-7">
      <div
        aria-hidden="true"
        style={{
          transformOrigin: "top center",
          transform: drawn ? "scaleY(1)" : "scaleY(0)",
        }}
        className={`absolute left-[7px] top-2 bottom-2 w-[1.5px] transition-transform duration-300 ease-[var(--ease-out)] ${
          isDark ? "bg-chrome-700" : "bg-border"
        }`}
      />
      <ol aria-label={ariaLabel} className="space-y-3">
        {stops.map((stop, idx) => {
          const isDone = stop.status === "done";
          const isCurrent = stop.status === "current";
          const code = stop.code || String(idx + 1).padStart(2, "0");

          return (
            <li
              key={stop.id ?? code}
              style={
                stagger && !isReduced
                  ? { animationDelay: `${idx * 55}ms` }
                  : undefined
              }
              className={`relative flex items-center justify-between gap-3 text-sm ${
                stagger && !isReduced ? "animate-stop-reveal" : ""
              }`}
            >
              <span className="absolute -left-7 flex h-4 w-4 items-center justify-center">
                {isCurrent && (
                  <span
                    aria-hidden="true"
                    className="animate-signal-ring absolute inset-0 rounded-full bg-signal"
                  />
                )}
                <span
                  aria-hidden="true"
                  className={`relative flex h-4 w-4 items-center justify-center rounded-full border-2 ${
                    isDone
                      ? isDark
                        ? "border-signal bg-signal"
                        : "border-bar-done bg-bar-done"
                      : isCurrent
                        ? isDark
                          ? "border-signal bg-chrome-950"
                          : "border-bar-current bg-surface"
                        : isDark
                          ? "border-chrome-outline bg-chrome-950"
                          : "border-bar-locked bg-surface"
                  }`}
                >
                  {isCurrent && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isDark ? "bg-signal" : "bg-bar-current"
                      }`}
                    />
                  )}
                </span>
              </span>

              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={`font-mono text-[11px] font-medium tabular-nums ${
                    isCurrent
                      ? isDark
                        ? "text-signal"
                        : "text-current"
                      : isDone
                        ? isDark
                          ? "text-on-chrome"
                          : "text-ink"
                        : isDark
                          ? "text-on-chrome-muted"
                          : "text-muted"
                  }`}
                >
                  {code}
                </span>
                <span
                  className={`font-mono text-xs uppercase tracking-wide ${
                    isCurrent
                      ? isDark
                        ? "font-medium text-signal"
                        : "font-medium text-ink"
                      : isDone
                        ? isDark
                          ? "text-on-chrome"
                          : "text-ink"
                        : isDark
                          ? "text-on-chrome-muted"
                          : "text-muted"
                  }`}
                >
                  {stop.label}
                </span>
              </div>

              {stop.count !== undefined && (
                <span className="font-mono text-[11px] tabular-nums text-muted">
                  {stop.count}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
