import { AlertCircle, CheckCircle2, Clock, Lock } from "lucide-react";
import { useEffect, useRef, useState } from "react";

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

export function StatusBadge({ variant = "locked", label, flashKey }) {
  const config = STATUS_CONFIG[variant] || STATUS_CONFIG.locked;
  const Icon = config.icon;
  const prevTriggerRef = useRef({ variant, flashKey });
  const [flashing, setFlashing] = useState(false);

  useEffect(() => {
    const prev = prevTriggerRef.current;
    if (prev.variant === variant && prev.flashKey === flashKey) {
      return undefined;
    }
    prevTriggerRef.current = { variant, flashKey };
    setFlashing(true);
    const timer = setTimeout(() => setFlashing(false), 320);
    return () => clearTimeout(timer);
  }, [variant, flashKey]);

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-tag border px-2.5 py-0.5 text-xs font-medium transition-colors duration-150 ${
        config.classes
      } ${flashing ? "animate-status-flash" : ""}`}
    >
      <Icon size={15} strokeWidth={1.75} aria-hidden="true" />
      <span>{label || config.defaultLabel}</span>
    </span>
  );
}
