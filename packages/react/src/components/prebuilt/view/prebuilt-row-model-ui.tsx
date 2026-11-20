import type { ChangeEvent, ReactElement, SyntheticEvent } from "react";
import { getDataGridFilterInputProps, useDataGridColumnFilter } from "../../../row-model/hooks.js";
import type { DataGrid } from "../../../types/index.js";

// biome-ignore lint/suspicious/noExplicitAny: any grid instance; only module lookups are used.
type AnyGrid = DataGrid<any, any, any>;

/** Plain `<input>` that drives the quick (global) filter. Class hooks only; no styling. */
export function PrebuiltQuickFilter({
  grid,
  label,
}: {
  readonly grid: AnyGrid;
  readonly label: string;
}): ReactElement {
  const handle = grid.getModule<
    { setGlobalFilter(value: unknown): void; getFilters(): { global?: unknown } },
    unknown
  >("filtering");
  const value = handle ? String(handle.api.getFilters().global ?? "") : "";

  return (
    <input
      type="search"
      className="data-grid-simple__quick-filter"
      aria-label={label}
      value={value}
      onChange={(event: ChangeEvent<HTMLInputElement>) =>
        handle?.api.setGlobalFilter(event.target.value)
      }
    />
  );
}

function stop(event: SyntheticEvent): void {
  event.stopPropagation();
}

/** A filter input rendered inside a column header; it never triggers sorting or selection. */
export function PrebuiltColumnFilter({
  grid,
  columnId,
  label,
}: {
  readonly grid: AnyGrid;
  readonly columnId: string;
  readonly label: string;
}): ReactElement {
  // Subscribes so the input follows the model; the props helper reads the fresh value.
  useDataGridColumnFilter(grid, columnId);

  const props = getDataGridFilterInputProps(grid, columnId);

  return (
    <input
      type="text"
      className="data-grid-simple__column-filter"
      aria-label={label}
      {...props}
      onClick={stop}
      onKeyDown={stop}
      onPointerDown={stop}
    />
  );
}

/** Decorative sort indicator; style it through `[data-sort]`. Announced via `aria-sort`. */
export function PrebuiltSortIndicator({
  direction,
}: {
  readonly direction: "asc" | "desc" | undefined;
}): ReactElement {
  return (
    <span
      className="data-grid-simple__sort-indicator"
      aria-hidden="true"
      {...(direction ? { "data-sort": direction } : {})}
    />
  );
}
