import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { EmptyState } from "./EmptyState.jsx";
import { Skeleton } from "./Skeleton.jsx";

export function DataTable({
  columns,
  rows = [],
  rowKey = "id",
  loading = false,
  emptyIcon,
  emptyTitle = "No records found",
  emptyDescription,
  initialSort = null,
  sort: controlledSort = undefined,
  onSortChange = null,
  caption,
  onRowSelect,
  selectedRowKey = null,
  footerRow = null,
  minWidthClass = "min-w-[680px]",
  compact = false,
}) {
  const [internalSort, setInternalSort] = useState(initialSort);
  const [sortAnnouncement, setSortAnnouncement] = useState("");
  const animatedOnceRef = useRef(false);
  const sort = controlledSort !== undefined ? controlledSort : internalSort;

  const sortedRows = useMemo(() => {
    if (onSortChange) return rows;
    if (!sort?.key || rows.length === 0) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col) return rows;

    const factor = sort.dir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const av = col.sortValue ? col.sortValue(a) : a[col.key];
      const bv = col.sortValue ? col.sortValue(b) : b[col.key];
      if (av === bv) return 0;
      if (av === null || av === undefined) return 1;
      if (bv === null || bv === undefined) return -1;
      if (typeof av === "number" && typeof bv === "number") {
        return (av - bv) * factor;
      }
      return (
        String(av).localeCompare(String(bv), undefined, {
          numeric: true,
          sensitivity: "base",
        }) * factor
      );
    });
  }, [columns, onSortChange, rows, sort]);

  const shouldStaggerRows = !loading && sortedRows.length > 0 && !animatedOnceRef.current;
  if (shouldStaggerRows) {
    animatedOnceRef.current = true;
  }

  function toggleSort(col) {
    if (!col.sortable) return;
    const nextDir =
      sort?.key === col.key && sort.dir === "asc" ? "desc" : "asc";
    const nextSort = { key: col.key, dir: nextDir };
    setSortAnnouncement(
      `Sorted by ${col.label}, ${
        nextDir === "asc" ? "ascending" : "descending"
      }`,
    );
    if (onSortChange) {
      onSortChange(nextSort);
    } else {
      setInternalSort(nextSort);
    }
  }

  return (
    <div className="overflow-hidden rounded-panel border border-border bg-surface shadow-card">
      <div aria-live="polite" className="sr-only">
        {sortAnnouncement}
      </div>

      <div className="overflow-x-auto">
        <table className={`w-full ${minWidthClass} border-collapse text-left`}>
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead className="sticky top-0 z-10 border-b border-border bg-surface-subtle">
            <tr>
              {columns.map((col) => {
                const isSorted = sort?.key === col.key;
                const ariaSort = col.sortable
                  ? isSorted
                    ? sort.dir === "asc"
                      ? "ascending"
                      : "descending"
                    : "none"
                  : undefined;

                return (
                  <th
                    key={col.key}
                    scope="col"
                    aria-sort={ariaSort}
                    className={`${
                      compact ? "px-2.5 py-2.5" : "px-4 py-3"
                    } whitespace-nowrap font-mono text-[11px] font-medium uppercase tracking-wider text-muted ${
                      col.align === "right" ? "text-right" : "text-left"
                    }`}
                  >
                    {col.sortable ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(col)}
                        className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-tag px-1 -mx-1 hover:text-ink transition-colors duration-150 cursor-pointer ${
                          isSorted ? "text-ink" : "text-muted"
                        }`}
                      >
                        <span>{col.label}</span>
                        <span
                          aria-hidden="true"
                          className={`inline-flex transition-transform duration-150 ${
                            isSorted && sort.dir === "desc"
                              ? "rotate-180"
                              : "rotate-0"
                          }`}
                        >
                          {isSorted ? (
                            sort.dir === "asc" ? (
                              <ArrowUp size={14} strokeWidth={1.75} />
                            ) : (
                              <ArrowDown
                                size={14}
                                strokeWidth={1.75}
                                className="rotate-180"
                              />
                            )
                          ) : (
                            <ArrowUpDown size={14} strokeWidth={1.75} />
                          )}
                        </span>
                      </button>
                    ) : (
                      col.label
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>

          {(loading || sortedRows.length > 0) && (
            <tbody className="divide-y divide-border text-sm transition-opacity duration-150">
              {loading &&
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={`skeleton-${idx}`}>
                    {columns.map((col) => (
                      <td key={col.key} className="px-4 py-3.5">
                        <Skeleton className="h-4 w-3/4" />
                      </td>
                    ))}
                  </tr>
                ))}

              {!loading &&
                sortedRows.map((row, idx) => {
                  const keyVal = row[rowKey] ?? idx;
                  const isSelected =
                    selectedRowKey !== null && selectedRowKey === keyVal;

                  return (
                    <tr
                      key={keyVal}
                      tabIndex={onRowSelect ? 0 : undefined}
                      aria-selected={onRowSelect ? isSelected : undefined}
                      onClick={
                        onRowSelect
                          ? (e) => {
                              if (e.target.closest("button, a, select, input")) {
                                return;
                              }
                              onRowSelect(row, e);
                            }
                          : undefined
                      }
                      onKeyDown={
                        onRowSelect
                          ? (e) => {
                              if (e.key === "Enter") {
                                if (e.target.closest("button, a, select, input")) {
                                  return;
                                }
                                e.preventDefault();
                                onRowSelect(row, e);
                              }
                            }
                          : undefined
                      }
                      style={
                        idx < 10 ? { "--i": Math.min(idx, 9) } : undefined
                      }
                      className={`transition-colors duration-150 ${
                        onRowSelect ? "cursor-pointer" : ""
                      } ${
                        isSelected
                          ? "bg-brand-soft/65"
                          : "hover:bg-surface-subtle"
                      } ${idx < 10 ? "reveal stagger" : ""}`}
                    >
                      {columns.map((col) => (
                        <td
                          key={col.key}
                          className={`${
                            compact ? "px-2.5 py-3" : "px-4 py-3.5"
                          } align-middle ${
                            col.align === "right" ? "text-right" : "text-left"
                          } ${
                            col.mono
                              ? "font-mono text-xs tabular-nums text-ink"
                              : "text-ink"
                          }`}
                        >
                          {col.render ? col.render(row) : row[col.key] ?? "—"}
                        </td>
                      ))}
                    </tr>
                  );
                })}
            </tbody>
          )}

          {!loading && sortedRows.length > 0 && footerRow && (
            <tfoot className="border-t-2 border-border bg-surface-subtle text-sm font-semibold text-ink">
              {footerRow}
            </tfoot>
          )}
        </table>
      </div>

      {!loading && sortedRows.length === 0 && (
        <div className="border-t border-border reveal">
          <EmptyState
            icon={emptyIcon}
            title={emptyTitle}
            description={emptyDescription}
            flat
          />
        </div>
      )}
    </div>
  );
}
