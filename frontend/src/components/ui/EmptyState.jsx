import { Compass } from "lucide-react";
import { IconTile } from "./IconTile.jsx";

export function EmptyState({
  icon = Compass,
  title,
  description,
  action,
  flat = false,
}) {
  return (
    <div
      className={`text-center ${
        flat
          ? "py-8 px-4"
          : "rounded-panel border border-border bg-surface p-8 shadow-card"
      }`}
    >
      <div className="mx-auto flex justify-center">
        <IconTile icon={icon} tone="brand" />
      </div>
      <h2 className="mt-4 text-lg font-semibold text-ink">{title}</h2>
      {description && (
        <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">
          {description}
        </p>
      )}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}
