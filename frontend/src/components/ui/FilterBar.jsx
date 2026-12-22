import { ChevronDown, Search } from "lucide-react";

export function FilterBar({
  searchValue = "",
  onSearchChange,
  searchPlaceholder = "Search...",
  searchLabel = "Search",
  selects = [],
  actions,
  disabled = false,
}) {
  return (
    <div className="flex flex-col gap-3 rounded-panel border border-border bg-surface p-3.5 shadow-card lg:flex-row lg:items-center">
      <div className="relative flex-1 min-w-0">
        <Search
          size={16}
          strokeWidth={1.75}
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
        />
        <input
          type="search"
          aria-label={searchLabel}
          value={searchValue}
          onChange={(e) => onSearchChange?.(e.target.value)}
          placeholder={searchPlaceholder}
          disabled={disabled}
          className="block w-full min-h-[44px] rounded-control border border-border-strong bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-muted transition-colors duration-150 focus:border-brand disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:opacity-65"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {selects.map((sel) => (
          <div
            key={sel.id || sel.label}
            className="relative min-w-0 max-w-full"
          >
            <select
              aria-label={sel.label}
              value={sel.value}
              onChange={(e) => sel.onChange?.(e.target.value)}
              disabled={disabled || sel.disabled}
              className="h-[44px] w-full max-w-full appearance-none truncate rounded-control border border-border-strong bg-surface pl-3 pr-9 text-sm leading-[22px] text-ink transition-colors duration-150 focus:border-brand disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:opacity-65"
            >
              {sel.options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown
              size={15}
              strokeWidth={1.75}
              aria-hidden="true"
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
            />
          </div>
        ))}

        {actions}
      </div>
    </div>
  );
}
