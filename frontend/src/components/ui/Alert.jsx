import { AlertCircle, Info } from "lucide-react";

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

export function Alert({ variant = "info", title, children, className = "" }) {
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
    </div>
  );
}
