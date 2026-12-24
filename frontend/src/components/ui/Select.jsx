import { ChevronDown } from "lucide-react";
import { Children, isValidElement } from "react";

function resolveSelectedLabel({ options, children, value, defaultValue }) {
  const activeVal = value !== undefined ? String(value) : defaultValue !== undefined ? String(defaultValue) : null;

  if (options.length > 0) {
    if (activeVal !== null) {
      const match = options.find((opt) => String(opt.value) === activeVal);
      if (match) return match.label;
    }
    return options[0]?.label ?? "";
  }

  const childOptions = Children.toArray(children).filter(
    (child) => isValidElement(child) && child.type === "option",
  );
  if (activeVal !== null) {
    const match = childOptions.find((opt) => String(opt.props.value) === activeVal);
    if (match) return match.props.children;
  }
  return childOptions[0]?.props?.children ?? "";
}

export function Select({
  id,
  label,
  hint,
  error,
  options = [],
  children,
  className = "",
  disabled = false,
  value,
  defaultValue,
  ...rest
}) {
  const describedBy = error
    ? `${id}-error`
    : hint
      ? `${id}-hint`
      : undefined;

  const selectedLabel = resolveSelectedLabel({
    options,
    children,
    value,
    defaultValue,
  });

  return (
    <div className={`space-y-1.5 min-w-0 ${className}`}>
      {label && (
        <label htmlFor={id} className="block text-xs font-medium text-ink">
          {label}
        </label>
      )}
      <div className="relative min-w-0 max-w-full">
        {/* Keep native <select> interactive for keyboard, screen readers, and popup menus
            while hiding Chromium's native triangle with opacity-0 over the styled face. */}
        <select
          id={id}
          disabled={disabled}
          value={value}
          defaultValue={defaultValue}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={describedBy}
          className="cf-select peer absolute inset-0 z-10 h-full w-full cursor-pointer appearance-none opacity-0 disabled:cursor-not-allowed"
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

        <div
          aria-hidden="true"
          className={`flex h-[44px] w-full min-w-0 items-center justify-between gap-2 rounded-control border bg-surface px-3 text-sm text-ink transition-colors duration-150 peer-focus-visible:border-brand peer-focus-visible:outline-2 peer-focus-visible:outline-brand peer-focus-visible:outline-offset-2 peer-focus-visible:shadow-[0_0_0_3px_rgb(21_83_166/0.25)] peer-disabled:bg-surface-subtle peer-disabled:opacity-65 ${
            error
              ? "border-bar-danger peer-focus-visible:border-bar-danger peer-focus-visible:outline-bar-danger peer-focus-visible:shadow-[0_0_0_3px_rgb(217_56_43/0.25)]"
              : "border-border-strong"
          }`}
        >
          <span className="min-w-0 flex-1 truncate whitespace-nowrap">
            {selectedLabel}
          </span>
          <ChevronDown
            size={16}
            strokeWidth={1.75}
            className="shrink-0 text-muted"
          />
        </div>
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
