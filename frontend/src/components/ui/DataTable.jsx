import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { useMemo, useState } from "react";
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
  caption,
}) {
  const [sort, setSort] = useState(initialSort);
  const [sortAnnouncement, setSortAnnouncement] = useState("");

  const sortedRows = useMemo(() => {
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
      return String(av).localeCompare(String(bv)) * factor;
    });
  }, [columns, rows, sort]);

  function toggleSort(col) {
    if (!col.sortable) return;
    setSort((prev) => {
      const nextDir =
        prev?.key === col.key && prev.dir === "asc" ? "desc" : "asc";
      setSortAnnouncement(
        `Sorted by ${col.label}, ${
          nextDir === "asc" ? "ascending" : "descending"
        }`,
      );
      return { key: col.key, dir: nextDir };
    });
  }

  return (
    <div className="overflow-hidden rounded-panel border border-border bg-surface shadow-card">
      <div aria-live="polite" className="sr-only">
        {sortAnnouncement}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] border-collapse text-left">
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
                    className={`px-4 py-3 font-mono text-[11px] font-medium uppercase tracking-wider text-muted ${
                      col.align === "right" ? "text-right" : "text-left"
                    }`}
                  >
                    {col.sortable ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(col)}
                        className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-tag px-1 -mx-1 hover:text-ink transition-colors duration-150 cursor-pointer ${
                          isSorted ? "text-ink" : "text-muted"
                        }`}
                      >
                        <span>{col.label}</span>
                        {isSorted ? (
                          sort.dir === "asc" ? (
                            <ArrowUp
                              size={14}
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          ) : (
                            <ArrowDown
                              size={14}
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          )
                        ) : (
                          <ArrowUpDown
                            size={14}
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        )}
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
            <tbody className="divide-y divide-border text-sm">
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
                sortedRows.map((row, idx) => (
                  <tr
                    key={row[rowKey] ?? idx}
                    className="hover:bg-surface-subtle transition-colors duration-150"
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-4 py-3.5 align-middle ${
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
                ))}
            </tbody>
          )}
        </table>
      </div>

      {!loading && sortedRows.length === 0 && (
        <div className="border-t border-border">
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
