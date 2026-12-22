import { AlertCircle, Info, X } from "lucide-react";

const ALERT_VARIANTS = {
  info: {
    icon: Info,
    wrapper: "border-info/25 bg-info-bg text-info",
    role: "status",
  },
  error: {
    icon: AlertCircle,
    wrapper: "border-danger/30 bg-danger-bg text-danger",
    role: "alert",
  },
};

export function Alert({
  variant = "info",
  title,
  children,
  onDismiss = null,
  className = "",
}) {
  const config = ALERT_VARIANTS[variant] || ALERT_VARIANTS.info;
  const Icon = config.icon;

  return (
    <div
      role={config.role}
      aria-live={variant === "error" ? "assertive" : "polite"}
      className={`flex items-start gap-3 rounded-panel border px-4 py-3 text-sm ${config.wrapper} ${className}`}
    >
      <Icon
        size={20}
        strokeWidth={1.75}
        className="mt-0.5 shrink-0"
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && (
          <div className={`${title ? "mt-0.5" : ""} text-ink`}>{children}</div>
        )}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="inline-flex min-h-[44px] min-w-[44px] -my-2 -mr-2 shrink-0 items-center justify-center rounded-control text-muted hover:bg-surface/60 hover:text-ink transition-colors duration-150 cursor-pointer"
        >
          <X size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
