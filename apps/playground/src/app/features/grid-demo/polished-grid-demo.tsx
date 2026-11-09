import { useCallback, useRef, useState } from "react";
import {
  Grid,
  GridBody,
  GridCell,
  GridColumnHeader,
  GridEditor,
  GridHeader,
  GridHeaderRow,
  GridRow,
  createDataGrid,
} from "@zealamic/data-grid-react";
import type { DataGridColumn } from "@zealamic/data-grid-react";
import { ExcelInputEditor, ExcelSelectEditor } from "./excel-editors";
import type { Order } from "./excel-types";
import type { DataGridClipboardOperationResult } from "@zealamic/data-grid-react";
import { formatClipboardResult } from "./clipboard-status";
import { validateOrderCellChange, validateOrderEdit } from "./excel-validation";
import { useOutsideGridBlur } from "./use-outside-grid-blur";

const orders: Order[] = [
  { id: 1, product: "Notebook", status: "Pending" },
  { id: 2, product: "Desk lamp", status: "Packed" },
  { id: 3, product: "Travel mug", status: "Shipped" },
  { id: 4, product: "Mechanical keyboard", status: "Pending" },
  { id: 5, product: "USB-C hub", status: "Packed" },
];

const columns: readonly DataGridColumn<Order, number, string>[] = [
  { id: "product", getValue: (row) => row.product, component: ExcelInputEditor },
  { id: "status", getValue: (row) => row.status, component: ExcelSelectEditor },
];

const grid = createDataGrid<Order, number, string>({
  rows: orders,
  columns,
  getRowId: (row) => row.id,
  validateEdit: validateOrderEdit,
  commitEdit: (context) => {
    (context.row as unknown as Record<string, unknown>)[String(context.column.id)] = context.value;
  },
  validateCellChange: validateOrderCellChange,
  commitCellChanges: (changes) => {
    for (const change of changes) {
      (change.row as unknown as Record<string, unknown>)[String(change.column.id)] =
        change.value === null ? "" : change.value;
    }
  },
  history: { limit: 20 },
});

grid.selectCell({ rowId: 1, columnId: "product" });

export function PolishedGridDemo() {
  const tableRef = useRef<HTMLDivElement>(null);
  useOutsideGridBlur(grid, tableRef);

  const [clipboardLabel, setClipboardLabel] = useState("none");
  const handleClipboardResult = useCallback(
    (result: DataGridClipboardOperationResult<number, string>) => {
      setClipboardLabel(formatClipboardResult(result));
    },
    [],
  );

  const handleGridPointerDown = (event: React.PointerEvent<HTMLElement>) => {
    const editing = grid.getState().editing;

    if (!editing || !(event.target instanceof Element)) {
      return;
    }

    const target = event.target.closest<HTMLElement>("[data-data-grid-cell]");
    const rowId = Number(target?.dataset.rowId);
    const columnId = target?.dataset.columnId;

    if (
      !target ||
      !Number.isInteger(rowId) ||
      !columnId ||
      (editing.cell.rowId === rowId && editing.cell.columnId === columnId)
    ) {
      return;
    }

    event.preventDefault();

    void grid.commitEdit(editing.id).then((result) => {
      if (result.status === "committed" || result.status === "unchanged") {
        grid.selectCell({ rowId, columnId });
        window.setTimeout(() => target.focus(), 0);
      }
    });
  };

  return (
    <section className="demo" aria-labelledby="polished-demo-heading">
      <div className="demo-heading">
        <div>
          <p className="eyebrow">Playground · Polished table</p>
          <h2 id="polished-demo-heading">Fixed-height inline editing</h2>
        </div>
        <p className="hint">
          A more presentation-focused table with hover, selection, and focus rings. Editors are
          absolutely overlaid inside the cell, so focusing or editing never changes row height.
          Clicking outside the table commits an active edit and clears cell focus/selection.
        </p>
      </div>

      <div className="status" aria-live="polite">
        <span>
          Clipboard: <strong data-testid="polished-status-clipboard">{clipboardLabel}</strong>
        </span>
      </div>

      <div ref={tableRef} className="polished-table-wrap">
        <Grid
          grid={grid}
          as="table"
          rowCount={orders.length + 1}
          columnCount={columns.length}
          aria-label="Polished orders"
          aria-describedby="polished-grid-instructions"
          className="polished-grid"
          onClipboardResult={handleClipboardResult}
          onPointerDown={handleGridPointerDown}
        >
          <GridHeader as="thead">
            <GridHeaderRow as="tr" rowIndex={1}>
              <GridColumnHeader<Order, number, string>
                as="th"
                columnId="product"
                columnIndex={1}
                scope="col"
              >
                Product
              </GridColumnHeader>
              <GridColumnHeader<Order, number, string>
                as="th"
                columnId="status"
                columnIndex={2}
                scope="col"
              >
                Status
              </GridColumnHeader>
            </GridHeaderRow>
          </GridHeader>

          <GridBody as="tbody">
            {orders.map((order, rowIndex) => (
              <GridRow<Order, number>
                key={order.id}
                as="tr"
                rowId={order.id}
                rowIndex={rowIndex + 2}
                className="polished-row"
              >
                {columns.map((column, columnIndex) => (
                  <GridCell<Order, number, string>
                    key={String(column.id)}
                    as="td"
                    columnId={column.id}
                    columnIndex={columnIndex + 1}
                    className="polished-cell-host"
                    data-column-id={String(column.id)}
                    data-row-id={order.id}
                    data-testid={`polished-cell-${order.id}-${String(column.id)}`}
                  >
                    {({ value, editing }) => (
                      <>
                        <div
                          className="polished-cell"
                          onDoubleClick={() => {
                            if (!editing) {
                              grid.beginEdit({
                                rowId: order.id,
                                columnId: column.id,
                              });
                            }
                          }}
                        >
                          <span className="polished-value">{String(value)}</span>
                        </div>
                        {editing ? (
                          <div className="polished-editor-overlay">
                            <GridEditor />
                          </div>
                        ) : null}
                      </>
                    )}
                  </GridCell>
                ))}
              </GridRow>
            ))}
          </GridBody>
        </Grid>
      </div>

      <ul className="shortcuts" id="polished-grid-instructions">
        <li>
          <kbd>Hover</kbd> to inspect; click to select, double-click to edit
        </li>
        <li>
          <kbd>Enter</kbd> commit input; select commits when changed
        </li>
        <li>
          <kbd>Click</kbd> another cell to commit and move focus
        </li>
        <li>Click outside the table to clear focus and selection</li>
      </ul>
    </section>
  );
}
