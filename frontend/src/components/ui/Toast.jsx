import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

const ToastContext = createContext(null);

const TOAST_STYLES = {
  success: {
    icon: CheckCircle2,
    border: "border-bar-done/35",
    iconColor: "text-done",
  },
  error: {
    icon: AlertCircle,
    border: "border-bar-danger/40",
    iconColor: "text-danger",
  },
  info: {
    icon: Info,
    border: "border-brand/35",
    iconColor: "text-brand",
  },
};

function ToastItem({ toast, onDismiss }) {
  const config = TOAST_STYLES[toast.variant] || TOAST_STYLES.info;
  const Icon = config.icon;

  const remainingRef = useRef(5000);
  const startedAtRef = useRef(Date.now());
  const timerRef = useRef(null);

  const scheduleDismiss = useCallback(() => {
    clearTimeout(timerRef.current);
    startedAtRef.current = Date.now();
    timerRef.current = setTimeout(() => {
      onDismiss(toast.id);
    }, remainingRef.current);
  }, [onDismiss, toast.id]);

  const pauseTimer = useCallback(() => {
    clearTimeout(timerRef.current);
    const elapsed = Date.now() - startedAtRef.current;
    remainingRef.current = Math.max(0, remainingRef.current - elapsed);
  }, []);

  useEffect(() => {
    scheduleDismiss();
    return () => clearTimeout(timerRef.current);
  }, [scheduleDismiss]);

  return (
    <div
      role="status"
      onMouseEnter={pauseTimer}
      onMouseLeave={scheduleDismiss}
      onFocus={pauseTimer}
      onBlur={scheduleDismiss}
      className={`animate-toast-in pointer-events-auto flex items-start gap-3 rounded-panel border bg-surface px-4 py-3 shadow-float ${config.border}`}
    >
      <Icon
        size={18}
        strokeWidth={1.75}
        className={`mt-0.5 shrink-0 ${config.iconColor}`}
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        {toast.title && (
          <p className="text-sm font-semibold text-ink">{toast.title}</p>
        )}
        {toast.message && (
          <p className="mt-0.5 text-sm text-muted">{toast.message}</p>
        )}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
        className="-mr-2 -mt-1 inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-control text-muted hover:bg-surface-subtle hover:text-ink transition-colors duration-150 cursor-pointer"
      >
        <X size={16} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </div>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextIdRef = useRef(1);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(({ variant = "info", title, message }) => {
    const id = nextIdRef.current++;
    setToasts((prev) => [...prev.slice(-3), { id, variant, title, message }]);
    return id;
  }, []);

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}
      <div
        aria-live="polite"
        aria-relevant="additions"
        className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2"
      >
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={dismissToast} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return ctx;
}
