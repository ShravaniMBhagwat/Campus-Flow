export function BrandMark({
  tone = "light",
  compact = false,
  iconOnly = false,
  tagline = "ADMISSION TRACKING",
}) {
  const isDark = tone === "dark";
  const tileSize = compact ? 34 : 40;

  return (
    <span className="inline-flex min-w-0 max-w-full items-center gap-2.5 select-none">
      <svg
        width={tileSize}
        height={tileSize}
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="0.5"
          y="0.5"
          width="39"
          height="39"
          rx="9.5"
          fill="#0A1B2A"
          stroke="#1F3E5A"
        />
        <line
          x1="9"
          y1="26"
          x2="20"
          y2="14"
          stroke="#F5B324"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <line
          x1="20"
          y1="14"
          x2="31"
          y2="14"
          stroke="#F5B324"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle cx="9" cy="26" r="3" fill="#F5B324" />
        <circle
          cx="20"
          cy="14"
          r="3.2"
          fill="#0A1B2A"
          stroke="#F5B324"
          strokeWidth="2"
        />
        <circle cx="31" cy="14" r="3" fill="#F5B324" />
      </svg>

      {!iconOnly && (
        <span className="flex min-w-0 flex-col leading-none">
          <span
            className={`truncate font-semibold tracking-tight ${
              compact ? "text-base" : "text-[17px]"
            } ${isDark ? "text-on-chrome" : "text-ink"}`}
          >
            Campus Flow
          </span>
          <span
            className={`mt-1 truncate font-mono text-[11px] font-medium uppercase tracking-wider ${
              isDark ? "text-on-chrome-muted" : "text-muted"
            }`}
          >
            {tagline}
          </span>
        </span>
      )}
    </span>
  );
}
