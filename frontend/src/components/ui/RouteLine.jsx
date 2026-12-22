import { Lock } from "lucide-react";
import { useEffect, useState } from "react";
import { useReducedMotion } from "../../hooks/useReducedMotion.js";

export function RouteLine({
  stops = [],
  orientation = "vertical",
  theme = "light",
  compact = false,
  stagger = false,
  animateDraw = false,
  drawDurationMs = 300,
  showStatusIcons = false,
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

  if (orientation === "horizontal" && compact) {
    return (
      <ol
        aria-label={ariaLabel}
        className="relative grid w-full grid-cols-10 items-center pt-1 pb-1"
      >
        <div
          aria-hidden="true"
          style={{
            transformOrigin: "left center",
            transform: drawn ? "scaleX(1)" : "scaleX(0)",
            transitionDuration: isReduced ? "0ms" : `${drawDurationMs}ms`,
          }}
          className={`absolute left-[5%] right-[5%] top-[11px] h-[2px] transition-transform ease-[var(--ease-out)] ${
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
              title={stop.label || `Step ${code}`}
              aria-label={stop.label ? `${code} ${stop.label}` : `Step ${code}`}
              style={
                stagger && !isReduced
                  ? { animationDelay: `${Math.round((idx / Math.max(1, stops.length - 1)) * drawDurationMs)}ms` }
                  : undefined
              }
              className={`relative z-10 flex flex-col items-center ${
                stagger && !isReduced ? "animate-stop-pop" : ""
              }`}
            >
              <span
                aria-hidden="true"
                className={`flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 ${
                  isDone
                    ? "border-bar-done bg-bar-done"
                    : isCurrent
                      ? "border-signal bg-surface"
                      : "border-border-strong bg-surface"
                }`}
              >
                {isCurrent && <span className="h-1 w-1 rounded-full bg-signal" />}
              </span>
              <span className="mt-1.5 font-mono text-[11px] leading-none tabular-nums text-muted">
                {code}
              </span>
            </li>
          );
        })}
      </ol>
    );
  }

  if (orientation === "horizontal") {
    return (
      <div className="overflow-x-auto pb-2 @[910px]/pipeline:overflow-x-visible">
        <ol
          aria-label={ariaLabel}
          className="relative flex min-w-[820px] items-stretch justify-between gap-2 pt-2 @[910px]/pipeline:grid @[910px]/pipeline:min-w-0 @[910px]/pipeline:grid-cols-10 @[910px]/pipeline:gap-1"
        >
          <div
            aria-hidden="true"
            style={{
              transformOrigin: "left center",
              transform: drawn ? "scaleX(1)" : "scaleX(0)",
            }}
            className={`absolute left-5 right-5 @[910px]/pipeline:left-[5%] @[910px]/pipeline:right-[5%] top-[15px] h-[2px] transition-transform duration-300 ease-[var(--ease-out)] ${
              isDark ? "bg-chrome-700" : "bg-border"
            }`}
          />

          {stops.map((stop, idx) => {
            const isDone = stop.status === "done";
            const isCurrent = stop.status === "current";
            const code = stop.code || String(idx + 1).padStart(2, "0");
            const displayLabel = stop.shortLabel || stop.label;

            return (
              <li
                key={stop.id ?? code}
                title={stop.label}
                aria-label={`${code} ${stop.label}`}
                style={
                  stagger && !isReduced
                    ? { animationDelay: `${idx * 45}ms` }
                    : undefined
                }
                className={`relative flex w-[84px] shrink-0 flex-col items-center px-0.5 text-center @[910px]/pipeline:w-full ${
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
                <span className="mt-0.5 text-xs font-medium text-ink leading-tight">
                  {displayLabel}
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
    <div className={`relative ${showStatusIcons ? "pl-8" : "pl-7"}`}>
      <div
        aria-hidden="true"
        style={{
          transformOrigin: "top center",
          transform: drawn ? "scaleY(1)" : "scaleY(0)",
        }}
        className={`absolute ${
          showStatusIcons ? "left-[9px]" : "left-[7px]"
        } top-2 bottom-2 w-[1.5px] transition-transform duration-300 ease-[var(--ease-out)] ${
          isDark ? "bg-chrome-700" : "bg-border"
        }`}
      />
      <ol aria-label={ariaLabel} className={showStatusIcons ? "space-y-3.5" : "space-y-3"}>
        {stops.map((stop, idx) => {
          const isDone = stop.status === "done";
          const isCurrent = stop.status === "current";
          const isLocked = !isDone && !isCurrent;
          const code = stop.code || String(idx + 1).padStart(2, "0");

          return (
            <li
              key={stop.id ?? code}
              style={
                stagger && !isReduced
                  ? { animationDelay: `${idx * 55}ms` }
                  : undefined
              }
              className={`relative flex items-start justify-between gap-3 text-sm ${
                stagger && !isReduced ? "animate-stop-reveal" : ""
              }`}
            >
              <span
                className={`absolute ${
                  showStatusIcons ? "-left-8 h-5 w-5" : "-left-7 h-4 w-4"
                } top-0.5 flex items-center justify-center`}
              >
                {isCurrent && (
                  <span
                    aria-hidden="true"
                    className="animate-signal-ring absolute inset-0 rounded-full bg-signal"
                  />
                )}
                <span
                  aria-hidden="true"
                  className={`relative flex items-center justify-center rounded-full border-2 transition-colors duration-200 ${
                    showStatusIcons ? "h-5 w-5" : "h-4 w-4"
                  } ${
                    isDone
                      ? isDark
                        ? "border-chrome-done bg-chrome-done text-chrome-950"
                        : "border-bar-done bg-bar-done text-white"
                      : isCurrent
                        ? isDark
                          ? "border-signal bg-chrome-950"
                          : "border-bar-current bg-surface"
                        : isDark
                          ? "border-chrome-outline bg-chrome-950 text-on-chrome-muted"
                          : "border-bar-locked bg-locked-bg text-locked"
                  }`}
                >
                  {isDone && showStatusIcons && (
                    <svg
                      viewBox="0 0 12 12"
                      width="11"
                      height="11"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M2.25 6.25 L4.75 8.75 L9.75 3.25"
                        stroke="currentColor"
                        strokeWidth="2.1"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className={isReduced ? "" : "animate-check-draw"}
                      />
                    </svg>
                  )}
                  {isLocked && showStatusIcons && (
                    <Lock size={9} strokeWidth={2.2} aria-hidden="true" />
                  )}
                  {isCurrent && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isDark ? "bg-signal" : "bg-bar-current"
                      }`}
                    />
                  )}
                </span>
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-baseline gap-2.5">
                  <span
                    className={`font-mono text-[11px] font-medium tabular-nums shrink-0 ${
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
                    className={
                      showStatusIcons
                        ? `text-sm leading-snug ${
                            isCurrent
                              ? "font-semibold text-ink"
                              : isDone
                                ? "font-medium text-ink/85"
                                : "text-locked"
                          }`
                        : `font-mono text-xs uppercase tracking-wide ${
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
                          }`
                    }
                  >
                    {stop.label}
                  </span>
                </div>

                {stop.sublabel && (
                  <p
                    className={`mt-0.5 pl-6 text-xs leading-snug ${
                      isCurrent
                        ? "font-medium text-current"
                        : isDone
                          ? "text-done/90"
                          : "text-muted"
                    }`}
                  >
                    {stop.sublabel}
                  </p>
                )}

                {stop.extra && <div className="mt-2.5 pl-6">{stop.extra}</div>}
              </div>

              {stop.count !== undefined && (
                <span className="font-mono text-[11px] tabular-nums text-muted shrink-0">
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
