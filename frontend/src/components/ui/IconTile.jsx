const TONE_CLASSES = {
  brand: "bg-brand-soft text-brand border-brand/20",
  done: "bg-done-bg text-done border-done/20",
  current: "bg-current-bg text-current border-current/20",
  danger: "bg-danger-bg text-danger border-danger/20",
  neutral: "bg-locked-bg text-locked border-border",
};

export function IconTile({
  icon: Icon,
  tone = "brand",
  size = 20,
  className = "",
}) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-control border ${
        TONE_CLASSES[tone] || TONE_CLASSES.brand
      } ${className}`}
    >
      <Icon size={size} strokeWidth={1.75} />
    </span>
  );
}
