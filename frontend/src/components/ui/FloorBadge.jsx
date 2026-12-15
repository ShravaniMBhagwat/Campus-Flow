export function FloorBadge({ floor, label }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-tag border border-border bg-surface-subtle px-2.5 py-1 text-xs font-medium text-ink">
      <span className="font-mono text-[11px] font-medium tabular-nums text-brand">
        {floor}
      </span>
      {label && <span className="text-muted">{label}</span>}
    </span>
  );
}
