"use client";

import { useEffect, useRef, useState } from "react";
import {
  DataGridEditor,
  Grid,
  GridBody,
  GridCell,
  GridColumnHeader,
  GridColumnResizeHandle,
  GridCornerHeader,
  GridHeader,
  GridHeaderRow,
  GridRow,
  GridRowHeader,
  GridRowResizeHandle,
  columnLayout,
  createDataGrid,
  sorting,
  useDataGridAnnouncements,
  useDataGridColumnIds,
  useDataGridColumnSize,
  useDataGridColumnVisibility,
  useDataGridEditorFocusTarget,
  useDataGridHistory,
  useDataGridRowIds,
  useDataGridRowSize,
  useDataGridSorting,
  useDataGridState,
} from "@zealakit/datagrid-react";
import type { DataGrid, DataGridColumn, DataGridEditorProps } from "@zealakit/datagrid-react";
import { createOrders, type OrderRow } from "./data/orders";

/**
 * Custom headless text editor for the Base Components showcase.
 * Registers its input via `useDataGridEditorFocusTarget` so focus restores
 * cleanly across virtualized remounts without commit-on-blur.
 */
function CustomTextEditor({
  value,
  setValue,
  commit,
  cancel,
  registerFocusTarget,
  a11y,
}: DataGridEditorProps<OrderRow, string, string>) {
  const focusRef = useRef<HTMLInputElement>(null);
  useDataGridEditorFocusTarget(focusRef, registerFocusTarget);

  return (
    <input
      ref={focusRef}
      type="text"
      value={String(value ?? "")}
      onChange={(event) => setValue(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          void commit();
        } else if (event.key === "Escape") {
          event.preventDefault();
          cancel();
        }
      }}
      {...a11y}
    />
  );
}

const HEADLESS_COLUMNS: readonly DataGridColumn<OrderRow, string, string>[] = [
  { id: "orderCode", getValue: (row) => row.orderCode },
  { id: "customer", getValue: (row) => row.customer, component: CustomTextEditor },
  { id: "region", getValue: (row) => row.region },
  { id: "status", getValue: (row) => row.status },
  { id: "notes", getValue: (row) => row.notes, component: CustomTextEditor },
];

const COLUMN_TITLES: Readonly<Record<string, string>> = {
  orderCode: "Order",
  customer: "Customer (Editable)",
  region: "Region",
  status: "Status",
  notes: "Notes (Editable)",
};

function HeadlessColumnWidth({
  grid,
  columnId,
}: {
  readonly grid: DataGrid<OrderRow, string, string>;
  readonly columnId: string;
}) {
  const { width } = useDataGridColumnSize(grid, columnId);
  return <col style={{ width }} />;
}

function HeadlessRow({
  grid,
  rowId,
  rowIndex,
  columnIds,
}: {
  readonly grid: DataGrid<OrderRow, string, string>;
  readonly rowId: string;
  readonly rowIndex: number;
  readonly columnIds: readonly string[];
}) {
  const { height } = useDataGridRowSize(grid, rowId);

  return (
    <GridRow as="tr" rowId={rowId} rowIndex={rowIndex} style={{ height }}>
      <GridRowHeader as="th" scope="row" className="base-grid-row-header">
        {rowIndex - 1}
        <GridRowResizeHandle as="div" aria-label={`Resize row ${rowId}`} />
      </GridRowHeader>
      {columnIds.map((columnId, columnIndex) => (
        <GridCell key={columnId} as="td" columnId={columnId} columnIndex={columnIndex + 2}>
          {({ editing, value }) =>
            editing ? (
              <DataGridEditor grid={grid} cell={{ rowId, columnId }} />
            ) : columnId === "status" ? (
              <span className={`status-badge status-badge--${String(value)}`}>{String(value)}</span>
            ) : (
              <span>{String(value ?? "")}</span>
            )
          }
        </GridCell>
      ))}
    </GridRow>
  );
}

/**
 * Composable Base <Grid*> + Hooks showcase sharing one `createDataGrid` instance.
 * Demonstrates custom markup, column visibility/sorting modules, resizing,
 * and `@zealakit/ui-engine` live-region announcements.
 */
export function HeadlessShowcase() {
  const [rows, setRows] = useState<readonly OrderRow[]>(() => createOrders(30));

  // Create the grid instance once via lazy state initializer—never inside render.
  const [grid] = useState(() =>
    createDataGrid<OrderRow, string, string>({
      rows,
      columns: HEADLESS_COLUMNS,
      getRowId: (row) => row.id,
      capabilities: {
        editable: true,
        selectable: true,
        rangeSelectable: true,
        clipboard: { copy: true, cut: true, paste: true },
      },
      isCellEditable: ({ columnId }) => columnId === "customer" || columnId === "notes",
      history: { limit: 50, recordCommittedValues: true },
      modules: [sorting(), columnLayout()],
      commitEdit: ({ cell, value }) => {
        setRows((current) =>
          current.map((row) =>
            row.id === cell.rowId ? { ...row, [cell.columnId]: String(value ?? "") } : row,
          ),
        );
      },
      commitCellChanges: (changes) => {
        setRows((current) =>
          current.map((row) => {
            const match = changes.filter((c) => c.cell.rowId === row.id);
            if (match.length === 0) return row;
            const next: Record<string, unknown> = { ...row };
            for (const c of match) {
              next[c.cell.columnId] = String(c.value ?? "");
            }
            return next as OrderRow;
          }),
        );
      },
    }),
  );

  // Sync React state changes back into Core atomically without recreating the store.
  useEffect(() => {
    grid.updateView({ rows });
  }, [grid, rows]);

  useEffect(() => () => grid.dispose(), [grid]);

  const rowIds = useDataGridRowIds(grid);
  const columnIds = useDataGridColumnIds(grid);
  const state = useDataGridState(grid);
  const history = useDataGridHistory(grid);
  const sort = useDataGridSorting(grid);
  const visibility = useDataGridColumnVisibility(grid);
  const { announce } = useDataGridAnnouncements(grid);

  return (
    <section className="showcase-card" aria-label="Base Components and Hooks Showcase">
      <div className="showcase-toolbar">
        <div className="showcase-actions">
          <button
            type="button"
            className="showcase-btn"
            disabled={!history.canUndo}
            onClick={() => {
              void grid.undo();
            }}
          >
            Undo ({history.undoDepth})
          </button>
          <button
            type="button"
            className="showcase-btn"
            disabled={!history.canRedo}
            onClick={() => {
              void grid.redo();
            }}
          >
            Redo ({history.redoDepth})
          </button>
          <button
            type="button"
            className="showcase-btn"
            onClick={() => {
              visibility.toggleColumn("notes");
              announce("Toggled Notes column visibility");
            }}
          >
            Toggle Notes Column
          </button>
        </div>

        <div className="showcase-status-bar">
          <span>
            Active:{" "}
            <code>
              {state.activeCell
                ? `${state.activeCell.rowId} · ${state.activeCell.columnId}`
                : "none"}
            </code>
          </span>
          <span>
            Visible Columns: <code>{columnIds.length}</code>
          </span>
        </div>
      </div>

      <div className="base-grid-viewport" style={{ maxHeight: 420 }}>
        <Grid instance={grid} as="table" className="base-grid-table" aria-label="Headless Orders">
          <colgroup>
            <col style={{ width: 48 }} />
            {columnIds.map((columnId) => (
              <HeadlessColumnWidth key={columnId} grid={grid} columnId={columnId} />
            ))}
          </colgroup>
          <GridHeader as="thead">
            <GridHeaderRow as="tr" rowIndex={1}>
              <GridCornerHeader as="th">
                #
              </GridCornerHeader>
              {columnIds.map((columnId, columnIndex) => {
                const dir = sort.sorting.find((item) => item.columnId === columnId)?.direction;
                return (
                  <GridColumnHeader
                    key={columnId}
                    as="th"
                    className="base-grid-column-header"
                    columnId={columnId}
                    columnIndex={columnIndex + 2}
                  >
                    <button
                      type="button"
                      className="showcase-btn"
                      style={{ padding: "2px 8px", marginRight: 8 }}
                      onClick={(event) => {
                        sort.toggleSort(columnId, { multi: event.shiftKey });
                        announce(`Sorted ${columnId}`);
                      }}
                    >
                      {COLUMN_TITLES[columnId] ?? columnId}
                      {dir ? (dir === "asc" ? " ▲" : " ▼") : ""}
                    </button>
                    <GridColumnResizeHandle as="div" aria-label={`Resize ${columnId} column`} />
                  </GridColumnHeader>
                );
              })}
            </GridHeaderRow>
          </GridHeader>

          <GridBody as="tbody">
            {rowIds.map((rowId, rowIndex) => (
              <HeadlessRow
                key={rowId}
                grid={grid}
                rowId={rowId}
                rowIndex={rowIndex + 2}
                columnIds={columnIds}
              />
            ))}
          </GridBody>
        </Grid>
      </div>
    </section>
  );
}
