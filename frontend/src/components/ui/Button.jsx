import { Spinner } from "./Spinner.jsx";

const VARIANT_CLASSES = {
  primary:
    "bg-brand text-white border border-brand hover:bg-brand-hover hover:border-brand-hover",
  secondary:
    "bg-surface text-ink border border-border-strong hover:bg-surface-subtle",
  ghost:
    "bg-transparent text-ink border border-transparent hover:bg-locked-bg",
  danger:
    "bg-bar-danger text-white border border-bar-danger hover:opacity-90",
};

const SIZE_CLASSES = {
  sm: "min-h-[44px] px-3 text-sm",
  md: "min-h-[44px] px-4 text-sm sm:text-base",
  lg: "min-h-[48px] px-5 text-base",
};

export function Button({
  as: Component = "button",
  children,
  variant = "primary",
  size = "md",
  type = "button",
  loading = false,
  disabled = false,
  fullWidth = false,
  className = "",
  ...rest
}) {
  const isButton = Component === "button";
  const isDisabled = disabled || loading;

  return (
    <Component
      type={isButton ? type : undefined}
      disabled={isButton ? isDisabled : undefined}
      aria-busy={loading || undefined}
      className={`relative inline-flex items-center justify-center rounded-control font-medium transition-[background-color,border-color,color,opacity,transform] duration-150 active:scale-[0.98] disabled:active:scale-100 cursor-pointer disabled:cursor-not-allowed disabled:opacity-55 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...rest}
    >
      {/* Keep label in flow at opacity-0 while loading so button width never jumps */}
      <span
        className={`inline-flex items-center justify-center gap-2 transition-opacity duration-150 ${
          loading ? "opacity-0" : "opacity-100"
        }`}
      >
        {children}
      </span>
      {loading && (
        <span className="absolute inset-0 flex items-center justify-center">
          <Spinner size={16} label="Processing" className="text-current" />
        </span>
      )}
    </Component>
  );
}
