import { ClipboardCheck, GraduationCap } from "lucide-react";
import { MonoTag } from "../ui/MonoTag.jsx";

const CATEGORY_SPECIFIC_ADMISSION_NAMES = new Set([
  "Caste certificate",
  "Caste validity certificate",
  "Non-creamy layer certificate",
]);

export function resolveChecklistItems({
  kind,
  documents,
  categoryConfirmed = true,
}) {
  if (!documents) return [];
  const rawList =
    kind === "admission"
      ? documents.admission
      : kind === "scholarship"
        ? documents.scholarship
        : [];
  if (!Array.isArray(rawList) || rawList.length === 0) return [];

  if (!categoryConfirmed) {
    // Before Step 1 confirms the student's category, show only common admission items.
    if (kind === "scholarship") return [];
    return rawList.filter(
      (item) => !CATEGORY_SPECIFIC_ADMISSION_NAMES.has(item?.name),
    );
  }

  return rawList;
}

export function DocumentChecklist({
  kind,
  title,
  items = [],
  categoryConfirmed = true,
  checkedMap = {},
  onToggleItem,
  embedded = true,
}) {
  const showUnconfirmedNotice = !categoryConfirmed;
  if (items.length === 0 && !showUnconfirmedNotice) {
    return null;
  }

  const Icon = kind === "scholarship" ? GraduationCap : ClipboardCheck;

  return (
    <div
      className={
        embedded
          ? "border-t border-border pt-3.5 space-y-2.5"
          : "rounded-control border border-border bg-surface-subtle p-3.5 space-y-2.5"
      }
    >
      {title && (
        <div className="flex flex-wrap items-center gap-2">
          <Icon
            size={15}
            strokeWidth={1.75}
            className="text-brand shrink-0"
            aria-hidden="true"
          />
          <h3 className="text-sm font-semibold text-ink">{title}</h3>
        </div>
      )}

      {showUnconfirmedNotice && (
        <p className="rounded-control border border-current/20 bg-current-bg px-3 py-2 text-xs font-medium text-current">
          Your category will be confirmed at the counter.
        </p>
      )}

      {items.length > 0 && (
        <>
          <p className="text-xs text-muted">
            Tick items as you pack them. This is only for you and is not saved.
          </p>

          <ul className="divide-y divide-border rounded-control border border-border bg-surface">
            {items.map((item) => {
              const key = `${kind}:${item.name}`;
              const isChecked = Boolean(checkedMap[key]);

              return (
                <li key={key}>
                  <label className="flex min-h-[44px] cursor-pointer items-start gap-3 px-3 py-2.5 transition-colors duration-150 hover:bg-surface-subtle">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => onToggleItem?.(key)}
                      className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded border-border-strong accent-brand"
                    />
                    <span className="min-w-0 flex-1 space-y-1 text-left">
                      <span
                        className={`block text-sm leading-snug break-words ${
                          isChecked
                            ? "text-muted line-through"
                            : "font-medium text-ink"
                        }`}
                      >
                        {item.name}
                      </span>
                      {(item.isConditional || item.note) && (
                        <span className="flex flex-wrap items-center gap-2 text-left">
                          {item.isConditional && (
                            <MonoTag variant="neutral">If applicable</MonoTag>
                          )}
                          {item.note && (
                            <span className="text-xs text-muted leading-snug">
                              {item.note}
                            </span>
                          )}
                        </span>
                      )}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
