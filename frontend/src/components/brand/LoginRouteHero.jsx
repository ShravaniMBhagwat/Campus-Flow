import { useEffect, useRef, useState } from "react";
import { ADMISSION_STAGES } from "../../data/stages.js";
import { useReducedMotion } from "../../hooks/useReducedMotion.js";

const ROUTE_PATH =
  "M 56 54 L 444 54 C 504 54, 504 152, 444 152 L 76 152 C 16 152, 16 250, 76 250 L 444 250";

const STOP_COORDS = [
  { x: 56, y: 54 },
  { x: 185, y: 54 },
  { x: 315, y: 54 },
  { x: 444, y: 54 },
  { x: 384, y: 152 },
  { x: 260, y: 152 },
  { x: 136, y: 152 },
  { x: 146, y: 250 },
  { x: 295, y: 250 },
  { x: 444, y: 250 },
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
    <div className="flex flex-col gap-5">
      <p className="sr-only">
        Decorative map showing the ten sequential campus admission stages from
        01 Reception through 10 Institute ID Card along an S-shaped route.
      </p>

      <svg
        viewBox="0 0 520 304"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
        className="h-auto w-full max-h-[300px] lg:max-h-[350px] xl:max-h-[410px]"
      >
        {/* Faint architectural grid reference lines */}
        <line x1="24" y1="54" x2="496" y2="54" stroke="#1F3E5A" strokeWidth="1" strokeDasharray="3 6" opacity="0.45" />
        <line x1="24" y1="152" x2="496" y2="152" stroke="#1F3E5A" strokeWidth="1" strokeDasharray="3 6" opacity="0.45" />
        <line x1="24" y1="250" x2="496" y2="250" stroke="#1F3E5A" strokeWidth="1" strokeDasharray="3 6" opacity="0.45" />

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
                  r="8.5"
                  fill={isCurrent ? "#F5B324" : isDone ? "#B9CFE6" : "#0A1B2A"}
                  stroke={isCurrent ? "#F5B324" : isDone ? "#B9CFE6" : "#3A5E80"}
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
              r="16.5"
              fill="#F5B324"
              fillOpacity="0.24"
              className="animate-signal-ring"
            />
          )}
          <circle
            r="12.5"
            fill="none"
            stroke="#F5B324"
            strokeWidth="2"
            strokeOpacity="0.85"
          />
        </g>
      </svg>

      {/* Reserved fixed-height label card (zero layout shift on crossfade) */}
      <div className="relative h-[68px] overflow-hidden rounded-control border border-chrome-700 bg-chrome-900/90 px-4 py-2.5">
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
  );
}
