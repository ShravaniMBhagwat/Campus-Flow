const VARIANT_CLASSES = {
  live: "bg-done-bg text-done border-done/25",
  info: "bg-info-bg text-info border-info/25",
  warn: "bg-current-bg text-current border-current/25",
  danger: "bg-danger-bg text-danger border-danger/25",
  neutral: "bg-locked-bg text-locked border-border",
  soon: "bg-locked-bg text-locked border-border",
  "soon-dark": "bg-chrome-900 text-on-chrome-muted border-chrome-700",
};

export function MonoTag({
  children,
  variant = "neutral",
  tone = "light",
  className = "",
}) {
  const resolvedVariant =
    variant === "soon" && tone === "dark" ? "soon-dark" : variant;

  return (
    <span
      className={`inline-flex items-center rounded-tag border px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider leading-tight whitespace-nowrap ${
        VARIANT_CLASSES[resolvedVariant] || VARIANT_CLASSES.neutral
      } ${className}`}
    >
      {children}
    </span>
  );
}
