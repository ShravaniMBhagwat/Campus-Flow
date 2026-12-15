import { useEffect, useRef, useState } from "react";
import { ADMISSION_STAGES } from "../../data/stages.js";
import { useReducedMotion } from "../../hooks/useReducedMotion.js";

const ROUTE_PATH =
  "M 68 62 L 434 62 C 492 62, 492 155, 434 155 L 86 155 C 28 155, 28 248, 86 248 L 434 248";

const STOP_COORDS = [
  { x: 68, y: 62 },
  { x: 190, y: 62 },
  { x: 312, y: 62 },
  { x: 434, y: 62 },
  { x: 374, y: 155 },
  { x: 254, y: 155 },
  { x: 134, y: 155 },
  { x: 152, y: 248 },
  { x: 293, y: 248 },
  { x: 434, y: 248 },
];

const STOPS = ADMISSION_STAGES.map((stage, idx) => ({
  ...stage,
  x: STOP_COORDS[idx].x,
  y: STOP_COORDS[idx].y,
}));

export function LoginRouteHero() {
  const isReducedMotion = useReducedMotion();
  const pathRef = useRef(null);
  const [pathLength, setPathLength] = useState(1250);
  const [activeIndex, setActiveIndex] = useState(0);
  const [prevIndex, setPrevIndex] = useState(null);
  const [crossfading, setCrossfading] = useState(false);

  useEffect(() => {
    if (pathRef.current) {
      setPathLength(Math.ceil(pathRef.current.getTotalLength()));
    }
  }, []);

  useEffect(() => {
    if (isReducedMotion) {
      setActiveIndex(0);
      setPrevIndex(null);
      setCrossfading(false);
      return undefined;
    }

    let intervalId = null;
    let fadeTimer = null;

    function startLoop() {
      clearInterval(intervalId);
      intervalId = setInterval(() => {
        if (document.hidden) return;
        setActiveIndex((current) => {
          const next = (current + 1) % STOPS.length;
          setPrevIndex(current);
          setCrossfading(false);
          requestAnimationFrame(() => {
            requestAnimationFrame(() => setCrossfading(true));
          });
          clearTimeout(fadeTimer);
          fadeTimer = setTimeout(() => {
            setPrevIndex(null);
            setCrossfading(false);
          }, 220);
          return next;
        });
      }, 3500);
    }

    function handleVisibilityChange() {
      if (document.hidden) {
        clearInterval(intervalId);
      } else {
        startLoop();
      }
    }

    if (!document.hidden) {
      startLoop();
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearInterval(intervalId);
      clearTimeout(fadeTimer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [isReducedMotion]);

  const activeStop = STOPS[activeIndex];
  const prevStop = prevIndex !== null ? STOPS[prevIndex] : null;

  return (
    <div className="flex flex-col gap-3">
      <p className="sr-only">
        Decorative map showing the ten sequential campus admission stages from
        01 Reception through 10 Institute ID Card along an S-shaped route.
      </p>

      <div className="rounded-panel border border-chrome-700 bg-chrome-900/90 p-4 lg:p-5">
        <svg
          viewBox="0 0 520 310"
          preserveAspectRatio="xMidYMid meet"
          aria-hidden="true"
          className="h-auto w-full max-h-[250px] lg:max-h-[300px] xl:max-h-[340px]"
        >
          {/* Faint architectural grid reference lines */}
          <line x1="36" y1="62" x2="484" y2="62" stroke="#1F3E5A" strokeWidth="1" strokeDasharray="3 6" opacity="0.45" />
          <line x1="36" y1="155" x2="484" y2="155" stroke="#1F3E5A" strokeWidth="1" strokeDasharray="3 6" opacity="0.45" />
          <line x1="36" y1="248" x2="484" y2="248" stroke="#1F3E5A" strokeWidth="1" strokeDasharray="3 6" opacity="0.45" />

          {/* Base S-curve track (draws in via stroke-dashoffset) */}
          <path
            ref={pathRef}
            d={ROUTE_PATH}
            fill="none"
            stroke="#3A5E80"
            strokeWidth="3.5"
            strokeLinecap="round"
            style={{ "--route-length": pathLength }}
            className={isReducedMotion ? "" : "animate-route-draw"}
          />

          {/* 10 stops positioned along the S-curve */}
          {STOPS.map((stop, idx) => {
            const isDone = idx < activeIndex;
            const isCurrent = idx === activeIndex;

            return (
              <g key={stop.id} transform={`translate(${stop.x}, ${stop.y})`}>
                <g
                  style={
                    isReducedMotion
                      ? undefined
                      : {
                          transformBox: "fill-box",
                          transformOrigin: "center",
                          animationDelay: `${950 + idx * 55}ms`,
                        }
                  }
                  className={isReducedMotion ? "" : "animate-stop-pop"}
                >
                  <circle
                    r="8"
                    fill={isDone || isCurrent ? "#F5B324" : "#0A1B2A"}
                    stroke={isDone || isCurrent ? "#F5B324" : "#3A5E80"}
                    strokeWidth="2.5"
                    className="transition-colors duration-300"
                  />
                  {isCurrent && <circle r="3" fill="#0A1B2A" />}
                  <text
                    x="0"
                    y="27"
                    textAnchor="middle"
                    fill={isCurrent ? "#F5B324" : isDone ? "#E8EEF5" : "#9DB0C4"}
                    fontSize="13.5"
                    fontFamily="var(--font-mono)"
                    fontWeight="500"
                  >
                    {stop.code}
                  </text>
                </g>
              </g>
            );
          })}

          {/* Smoothly travelling YOU ARE HERE beacon (transform-only) */}
          <g
            aria-hidden="true"
            style={{
              transform: `translate(${activeStop.x}px, ${activeStop.y}px)`,
              transition: isReducedMotion
                ? "none"
                : "transform 700ms var(--ease-in-out)",
            }}
          >
            {!isReducedMotion && (
              <circle
                r="16"
                fill="#F5B324"
                fillOpacity="0.24"
                className="animate-signal-ring"
              />
            )}
            <circle
              r="12"
              fill="none"
              stroke="#F5B324"
              strokeWidth="2"
              strokeOpacity="0.85"
            />
          </g>
        </svg>

        {/* Reserved fixed-height label card (zero layout shift on crossfade) */}
        <div className="relative mt-3 h-[68px] overflow-hidden rounded-control border border-chrome-700 bg-chrome-950 px-4 py-2.5">
          {prevStop && (
            <div
              className={`absolute inset-0 flex flex-col justify-center px-4 transition-[opacity,transform] duration-[180ms] ease-[var(--ease-out)] ${
                crossfading
                  ? "opacity-0 -translate-y-1.5"
                  : "opacity-100 translate-y-0"
              }`}
            >
              <span className="inline-flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-wider text-signal">
                <span className="h-2 w-2 rounded-full bg-signal" />
                YOU ARE HERE
              </span>
              <span className="mt-1 truncate font-mono text-sm font-medium uppercase tracking-wide text-on-chrome">
                {prevStop.code} {prevStop.upper}
              </span>
            </div>
          )}

          <div
            className={`absolute inset-0 flex flex-col justify-center px-4 transition-[opacity,transform] duration-[180ms] ease-[var(--ease-out)] ${
              prevStop && !crossfading
                ? "opacity-0 translate-y-1.5"
                : "opacity-100 translate-y-0"
            }`}
          >
            <span className="inline-flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-wider text-signal">
              <span className="h-2 w-2 rounded-full bg-signal" />
              YOU ARE HERE
            </span>
            <span className="mt-1 truncate font-mono text-sm font-medium uppercase tracking-wide text-on-chrome">
              {activeStop.code} {activeStop.upper}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
