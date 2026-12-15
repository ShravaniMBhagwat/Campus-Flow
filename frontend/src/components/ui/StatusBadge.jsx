import { AlertCircle, CheckCircle2, Clock, Lock } from "lucide-react";

const STATUS_CONFIG = {
  current: {
    icon: Clock,
    defaultLabel: "In progress",
    classes: "bg-current-bg text-current border-current/25",
  },
  done: {
    icon: CheckCircle2,
    defaultLabel: "Completed",
    classes: "bg-done-bg text-done border-done/25",
  },
  locked: {
    icon: Lock,
    defaultLabel: "Locked",
    classes: "bg-locked-bg text-locked border-border",
  },
  error: {
    icon: AlertCircle,
    defaultLabel: "Attention needed",
    classes: "bg-danger-bg text-danger border-danger/25",
  },
};

export function StatusBadge({ variant = "locked", label }) {
  const config = STATUS_CONFIG[variant] || STATUS_CONFIG.locked;
  const Icon = config.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-tag border px-2.5 py-0.5 text-xs font-medium ${config.classes}`}
    >
      <Icon size={15} strokeWidth={1.75} aria-hidden="true" />
      <span>{label || config.defaultLabel}</span>
    </span>
  );
}
