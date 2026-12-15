import { AlertCircle } from "lucide-react";
import { Button } from "./Button.jsx";
import { IconTile } from "./IconTile.jsx";

export function ErrorState({
  title = "Something went wrong",
  message,
  onRetry,
  retryLabel = "Try again",
}) {
  return (
    <div
      role="alert"
      className="rounded-panel border border-danger/30 bg-surface p-8 text-center shadow-card"
    >
      <div className="mx-auto flex justify-center">
        <IconTile icon={AlertCircle} tone="danger" />
      </div>
      <h2 className="mt-4 text-lg font-semibold text-ink">{title}</h2>
      {message && (
        <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">{message}</p>
      )}
      {onRetry && (
        <div className="mt-5 flex justify-center">
          <Button variant="secondary" onClick={onRetry}>
            {retryLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
