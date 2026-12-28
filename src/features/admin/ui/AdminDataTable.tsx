"use client";

import { useId, useMemo, useState, type ReactNode } from "react";
import { Card, cn } from "@/components/ui";

export interface AdminTableColumn<T> {
  readonly key: string;
  readonly header: string;
  readonly align?: "left" | "right";
  readonly sortValue?: (row: T) => string | number | null | undefined;
  readonly cell: (row: T) => ReactNode;
  readonly headerClassName?: string;
  readonly cellClassName?: string;
}

export interface AdminTableSortState {
  readonly key: string;
  readonly dir: "asc" | "desc";
}

export interface AdminDataTableProps<T> {
  rows: readonly T[];
  columns: readonly AdminTableColumn<T>[];
  getRowKey: (row: T) => string;
  title?: string;
  description?: string;
  ariaLabel?: string;
  /** Controlled search value. Omit to use internal search state with `searchFn`. */
  search?: string;
  onSearchChange?: (value: string) => void;
  /** Client-side search predicate receiving `(row, normalizedLowercaseQuery)`. */
  searchFn?: (row: T, query: string) => boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  searchLabel?: string;
  /** Extra controls placed next to the search input (e.g. role/status filters). */
  toolbar?: ReactNode;
  initialSort?: AdminTableSortState | null;
  emptyMessage?: string;
  noResultsMessage?: string;
  onRowClick?: (row: T) => void;
  className?: string;
}

function compareSortValues(
  a: string | number | null | undefined,
  b: string | number | null | undefined,
  dir: "asc" | "desc",
): number {
  if (a === b) return 0;
  if (a === null || a === undefined) return 1;
  if (b === null || b === undefined) return -1;
  const cmp =
    typeof a === "number" && typeof b === "number"
      ? a - b
      : String(a).localeCompare(String(b), undefined, { sensitivity: "base" });
  return dir === "asc" ? cmp : -cmp;
}

/** Searchable, sortable desktop data table for /admin directories. */
export function AdminDataTable<T>({
  rows,
  columns,
  getRowKey,
  title,
  description,
  ariaLabel = "Data table",
  search,
  onSearchChange,
  searchFn,
  searchable,
  searchPlaceholder = "Search...",
  searchLabel = "Search table",
  toolbar,
  initialSort = null,
  emptyMessage = "Nothing here yet.",
  noResultsMessage = "No matching records found.",
  onRowClick,
  className,
}: AdminDataTableProps<T>) {
  const searchId = useId();
  const [internalSearch, setInternalSearch] = useState("");
  const [sort, setSort] = useState<AdminTableSortState | null>(initialSort);

  const isControlledSearch = search !== undefined;
  const searchValue = isControlledSearch ? search : internalSearch;
  const showSearch = searchable ?? Boolean(searchFn || onSearchChange || isControlledSearch);

  function handleSearchChange(value: string) {
    if (!isControlledSearch) {
      setInternalSearch(value);
    }
    onSearchChange?.(value);
  }

  function handleToggleSort(columnKey: string) {
    setSort((prev) => {
      if (!prev || prev.key !== columnKey) {
        return { key: columnKey, dir: "asc" };
      }
      if (prev.dir === "asc") {
        return { key: columnKey, dir: "desc" };
      }
      return null;
    });
  }

  const visibleRows = useMemo(() => {
    const query = searchValue.trim().toLowerCase();
    const filtered =
      query && searchFn
        ? rows.filter((row) => searchFn(row, query))
        : rows;

    if (!sort) return filtered;
    const sortCol = columns.find((c) => c.key === sort.key);
    if (!sortCol?.sortValue) return filtered;

    const getVal = sortCol.sortValue;
    return [...filtered].sort((a, b) =>
      compareSortValues(getVal(a), getVal(b), sort.dir),
    );
  }, [rows, searchValue, searchFn, sort, columns]);

  const showHeaderBar = Boolean(title || description || showSearch || toolbar);

  return (
    <Card tone="paper" padding="lg" className={cn("rounded-card", className)}>
      {showHeaderBar && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {(title || description) && (
            <div>
              {title && (
                <h2 className="text-xl font-extrabold tracking-tight text-ink">
                  {title} ({visibleRows.length})
                </h2>
              )}
              {description && (
                <p className="mt-0.5 text-xs font-semibold text-ink-soft">
                  {description}
                </p>
              )}
            </div>
          )}

          {(toolbar || showSearch) && (
            <div className="ml-auto flex flex-wrap items-center gap-2">
              {toolbar}
              {showSearch && (
                <div>
                  <label htmlFor={searchId} className="sr-only">
                    {searchLabel}
                  </label>
                  <input
                    id={searchId}
                    type="search"
                    value={searchValue}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    placeholder={searchPlaceholder}
                    className="min-h-10 w-64 rounded-pill border border-muted bg-cream px-4 text-sm font-semibold text-ink placeholder:text-ink-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {rows.length === 0 ? (
        <div className="rounded-2xl bg-cream p-8 text-center">
          <p className="text-sm font-medium text-ink-soft">{emptyMessage}</p>
        </div>
      ) : visibleRows.length === 0 ? (
        <div className="rounded-2xl bg-cream p-8 text-center">
          <p className="text-sm font-medium text-ink-soft">{noResultsMessage}</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table
            aria-label={ariaLabel}
            className="w-full border-collapse text-left text-sm"
          >
            <thead>
              <tr className="border-b border-muted text-xs font-bold text-ink-soft">
                {columns.map((col) => {
                  const isSorted = sort?.key === col.key;
                  const ariaSort: "ascending" | "descending" | "none" | undefined =
                    col.sortValue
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
                      className={cn(
                        "px-3 py-3 align-middle whitespace-nowrap",
                        col.align === "right" && "text-right",
                        col.headerClassName,
                      )}
                    >
                      {col.sortValue ? (
                        <button
                          type="button"
                          onClick={() => handleToggleSort(col.key)}
                          className={cn(
                            "inline-flex items-center rounded-md px-1 py-0.5 text-xs font-extrabold whitespace-nowrap transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink",
                            isSorted ? "text-ink" : "text-ink-soft",
                            col.align === "right" && "justify-end",
                          )}
                        >
                          <span>{col.header}</span>
                          <span
                            aria-hidden="true"
                            className={cn(
                              "ml-1",
                              isSorted ? "text-ink" : "text-ink-soft/60",
                            )}
                          >
                            {isSorted ? (sort.dir === "asc" ? "↑" : "↓") : "↕"}
                          </span>
                        </button>
                      ) : (
                        <span className="text-xs font-extrabold text-ink-soft">
                          {col.header}
                        </span>
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-muted">
              {visibleRows.map((row) => (
                <tr
                  key={getRowKey(row)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn(
                    "transition-colors hover:bg-cream",
                    onRowClick && "cursor-pointer",
                  )}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cn(
                        "px-3 py-3 align-middle",
                        col.align === "right" && "text-right",
                        col.cellClassName,
                      )}
                    >
                      {col.cell(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
