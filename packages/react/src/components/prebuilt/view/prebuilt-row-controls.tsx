import { useDataGridMessages } from "../messages/resolve.js";
import type { ReactElement, ReactNode } from "react";
import { useEffect, useRef } from "react";
import {
  getDataGridRowDragHandleProps,
  useDataGridRowCheckbox,
  useDataGridRowDetail,
  useDataGridSelectAllCheckbox,
} from "../../../row-model/row-hooks.js";
import type { DataGrid as DataGridInstance } from "../../../types/index.js";
import type { ResolvedRowFeatures } from "../features.js";

export const CONTROLS_WIDTH = 64;

// oxlint-disable-next-line typescript/no-explicit-any -- the controls only call the identity-agnostic row hooks
type AnyGrid = DataGridInstance<any, any, any>;

function labelOf(label: string | ((rowId: unknown) => string), rowId: unknown): string {
  return typeof label === "function" ? label(rowId) : label;
}

/** Header cell of the controls column: the select-all checkbox (multiple mode only). */
export function PrebuiltSelectAllCell({
  grid,
  rows,
}: {
  readonly grid: AnyGrid;
  readonly rows: ResolvedRowFeatures;
}): ReactElement {
  return (
    <th scope="col" className="data-grid-simple__head-cell data-grid-simple__controls-head">
      {rows.selection?.mode === "multiple" ? (
        <SelectAllCheckbox grid={grid} label={rows.selection.selectAllLabel} />
      ) : null}
    </th>
  );
}

function SelectAllCheckbox({
  grid,
  label,
}: {
  readonly grid: AnyGrid;
  readonly label: string;
}): ReactElement {
  const {
    indeterminate,
    onChange,
    checked,
    "aria-checked": ariaChecked,
  } = useDataGridSelectAllCheckbox(grid);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (ref.current) {
      ref.current.indeterminate = indeterminate;
    }
  }, [indeterminate]);

  return (
    <input
      ref={ref}
      type="checkbox"
      aria-label={label}
      aria-checked={ariaChecked}
      checked={checked}
      onChange={onChange}
    />
  );
}

/** Leading cell of a data row: checkbox, drag handle and detail toggle. */
export function PrebuiltRowControlsCell({
  grid,
  rowId,
  rows,
  columnIndex,
  synthetic,
}: {
  readonly grid: AnyGrid;
  readonly rowId: unknown;
  readonly rows: ResolvedRowFeatures;
  readonly columnIndex: number;
  readonly synthetic: boolean;
}): ReactElement {
  return (
    <td
      {...{ role: "gridcell" as const }}
      aria-colindex={columnIndex}
      className="data-grid-simple__cell data-grid-simple__controls"
      style={{ width: CONTROLS_WIDTH }}
    >
      {synthetic ? null : (
        <>
          {rows.selection ? <RowCheckbox grid={grid} rowId={rowId} rows={rows} /> : null}
          {rows.operations?.reorder ? (
            <RowDragHandle grid={grid} rowId={rowId} rows={rows} />
          ) : null}
          {rows.detail ? <DetailToggle grid={grid} rowId={rowId} rows={rows} /> : null}
        </>
      )}
    </td>
  );
}

function RowCheckbox({
  grid,
  rowId,
  rows,
}: {
  readonly grid: AnyGrid;
  readonly rowId: unknown;
  readonly rows: ResolvedRowFeatures;
}): ReactElement {
  const props = useDataGridRowCheckbox(grid, rowId);
  const messages = useDataGridMessages();

  return (
    <input
      {...props}
      aria-label={labelOf(rows.selection?.rowLabel ?? messages.selectRow, rowId)}
      data-row-checkbox=""
    />
  );
}

function RowDragHandle({
  grid,
  rowId,
  rows,
}: {
  readonly grid: AnyGrid;
  readonly rowId: unknown;
  readonly rows: ResolvedRowFeatures;
}): ReactElement {
  const props = getDataGridRowDragHandleProps(grid, rowId, {
    ...(rows.operations?.onResult ? { onResult: rows.operations.onResult } : {}),
  });
  const messages = useDataGridMessages();

  return (
    <button
      type="button"
      className="data-grid-simple__drag-handle"
      aria-label={rows.operations?.dragLabel ?? messages.dragToReorder}
      {...props}
    >
      ⋮⋮
    </button>
  );
}

function DetailToggle({
  grid,
  rowId,
  rows,
}: {
  readonly grid: AnyGrid;
  readonly rowId: unknown;
  readonly rows: ResolvedRowFeatures;
}): ReactElement | null {
  const { expanded, canExpand, buttonProps } = useDataGridRowDetail(grid, rowId);
  const messages = useDataGridMessages();

  if (!canExpand) {
    return null;
  }

  const label = rows.detail?.toggleLabel
    ? rows.detail.toggleLabel(expanded)
    : expanded
      ? messages.collapseRow
      : messages.expandRow;

  return (
    <button
      type="button"
      className="data-grid-simple__detail-toggle"
      aria-label={label}
      {...buttonProps}
    >
      {expanded ? "▾" : "▸"}
    </button>
  );
}

/**
 * The detail panel below an expanded row. It is not a navigation row: no cells, no range, and it
 * carries no `aria-rowindex`; focus enters it only through your own content.
 */
export function PrebuiltDetailRow({
  grid,
  row,
  rowId,
  rows,
  colSpan,
}: {
  readonly grid: AnyGrid;
  readonly row: unknown;
  readonly rowId: unknown;
  readonly rows: ResolvedRowFeatures;
  readonly colSpan: number;
}): ReactNode {
  const { expanded, canExpand, panelProps } = useDataGridRowDetail(grid, rowId);

  if (!rows.detail || !expanded || !canExpand) {
    return null;
  }

  return (
    <tr className="data-grid-simple__detail-row" data-detail-for={String(rowId)}>
      <td
        {...{ role: "gridcell" as const }}
        colSpan={colSpan}
        className="data-grid-simple__detail-cell"
        {...panelProps}
      >
        {rows.detail.render(row as never, rowId)}
      </td>
    </tr>
  );
}
