import { ChevronDown } from "lucide-react";

export function Select({
  id,
  label,
  hint,
  error,
  options = [],
  children,
  className = "",
  disabled = false,
  ...rest
}) {
  const describedBy = error
    ? `${id}-error`
    : hint
      ? `${id}-hint`
      : undefined;

  return (
    <div className={`space-y-1.5 min-w-0 ${className}`}>
      {label && (
        <label htmlFor={id} className="block text-xs font-medium text-ink">
          {label}
        </label>
      )}
      <div className="relative flex items-center min-w-0 max-w-full">
        <select
          id={id}
          disabled={disabled}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={describedBy}
          style={{
            WebkitAppearance: "none",
            appearance: "none",
            backgroundImage: "none",
          }}
          className={`h-[44px] w-full max-w-full appearance-none overflow-hidden text-ellipsis whitespace-nowrap rounded-control border bg-surface pl-3 pr-9 text-sm text-ink transition-colors duration-150 focus:border-brand disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:opacity-65 [&::-ms-expand]:hidden ${
            error
              ? "border-bar-danger focus:outline-bar-danger"
              : "border-border-strong"
          }`}
          {...rest}
        >
          {options.length > 0
            ? options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))
            : children}
        </select>
        <ChevronDown
          size={16}
          strokeWidth={1.75}
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
        />
      </div>
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
