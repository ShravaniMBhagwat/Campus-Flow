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
      <img
        src="/kkw-logo.png"
        alt={iconOnly ? "KKW Admission Portal" : ""}
        aria-hidden={iconOnly ? undefined : true}
        width={tileSize}
        height={tileSize}
        className="shrink-0 rounded-control bg-surface object-contain p-0.5"
      />

      {!iconOnly && (
        <span className="flex min-w-0 flex-col leading-none">
          <span
            className={`truncate font-semibold tracking-tight ${
              compact ? "text-base" : "text-[17px]"
            } ${isDark ? "text-on-chrome" : "text-ink"}`}
          >
            KKW Admission Portal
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
