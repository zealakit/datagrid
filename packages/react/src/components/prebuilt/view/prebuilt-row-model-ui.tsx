import {
  type ChangeEvent,
  type ReactElement,
  type ReactNode,
  type SyntheticEvent,
  useEffect,
  useRef,
} from "react";
import { announce } from "@zealakit/ui-engine";
import {
  type DataGridPaginationResult,
  getDataGridFilterInputProps,
  useDataGridColumnFilter,
  useDataGridPagination,
} from "../../../row-model/hooks.js";
import type { DataGrid } from "../../../types/index.js";

// oxlint-disable-next-line typescript/no-explicit-any -- any grid instance; only module lookups are used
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

/** Indent + expand/collapse button rendered in a tree's first column. Class hooks only. */
export function PrebuiltTreeToggle({
  depth,
  canExpand,
  expanded,
  label,
  onToggle,
}: {
  readonly depth: number;
  readonly canExpand: boolean;
  readonly expanded: boolean;
  readonly label: string;
  readonly onToggle: () => void;
}): ReactElement {
  return (
    <span
      className="data-grid-simple__tree-indent"
      data-depth={depth}
      style={{ paddingInlineStart: `${depth * 1.25}em` }}
    >
      {canExpand ? (
        <button
          type="button"
          className="data-grid-simple__tree-toggle"
          aria-label={label}
          aria-expanded={expanded}
          tabIndex={-1}
          onPointerDown={stop}
          onClick={(event) => {
            event.stopPropagation();
            onToggle();
          }}
        />
      ) : (
        <span className="data-grid-simple__tree-spacer" aria-hidden="true" />
      )}
    </span>
  );
}

/** Default pager: previous / status / next. Labels are app-owned (`features.pagination`). */
export function PrebuiltPager({
  grid,
  previousLabel,
  nextLabel,
  statusLabel,
  renderPager,
}: {
  readonly grid: AnyGrid;
  readonly previousLabel: string;
  readonly nextLabel: string;
  readonly statusLabel: (pageNumber: number, pageCount: number) => string;
  readonly renderPager?: (page: DataGridPaginationResult) => ReactNode;
}): ReactElement {
  const page = useDataGridPagination(grid);
  const status = statusLabel(page.pageIndex + 1, page.pageCount);
  const spoken = useRef(status);

  // Only a change is announced; the text on screen already says where the user is.
  useEffect(() => {
    if (spoken.current === status) return;
    spoken.current = status;
    announce(status);
  }, [status]);

  if (renderPager) {
    return <>{renderPager(page)}</>;
  }

  return (
    <nav className="data-grid-simple__pager" aria-label={status}>
      <button
        type="button"
        className="data-grid-simple__pager-previous"
        disabled={!page.canPreviousPage}
        onClick={page.previousPage}
      >
        {previousLabel}
      </button>
      <span className="data-grid-simple__pager-status">{status}</span>
      <button
        type="button"
        className="data-grid-simple__pager-next"
        disabled={!page.canNextPage}
        onClick={page.nextPage}
      >
        {nextLabel}
      </button>
    </nav>
  );
}
