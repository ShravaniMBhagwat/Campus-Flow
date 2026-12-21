import { Eye, EyeOff } from "lucide-react";
import { useId, useState } from "react";

export function TextField({
  label,
  id: providedId,
  type = "text",
  hint,
  error,
  inputRef,
  className = "",
  inputClassName = "",
  ...rest
}) {
  const generatedId = useId();
  const inputId = providedId || generatedId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  const isPassword = type === "password";
  const [showPassword, setShowPassword] = useState(false);
  const resolvedType = isPassword && showPassword ? "text" : type;

  return (
    <div className={`space-y-1.5 ${className}`}>
      <label
        htmlFor={inputId}
        className="block text-sm font-medium text-ink"
      >
        {label}
      </label>

      <div className="relative">
        <input
          id={inputId}
          ref={inputRef}
          type={resolvedType}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={describedBy}
          className={`block w-full min-h-[44px] rounded-control border bg-surface px-3.5 py-2 text-base text-ink placeholder:text-muted transition-colors duration-150 ${
            error
              ? "border-danger focus:border-danger"
              : "border-border-strong focus:border-brand"
          } ${isPassword ? "pr-12" : ""} ${inputClassName}`}
          {...rest}
        />

        {isPassword && (
          <button
            type="button"
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute right-0 top-0 flex h-[44px] w-[44px] items-center justify-center rounded-r-control text-muted hover:text-ink transition-colors duration-150 cursor-pointer"
          >
            {showPassword ? (
              <EyeOff size={20} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Eye size={20} strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      {hint && (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      )}

      {error && (
        <p id={errorId} className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
