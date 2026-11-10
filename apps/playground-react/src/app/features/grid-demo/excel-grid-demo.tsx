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
} from "@zealakit/data-grid-react";
import type { DataGridColumn } from "@zealakit/data-grid-react";
import { useRef } from "react";
import { ExcelInputEditor, ExcelSelectEditor } from "./excel-editors";
import type { Order } from "./excel-types";
import { validateOrderCellChange, validateOrderEdit } from "./excel-validation";
import { useOutsideGridBlur } from "./use-outside-grid-blur";

const orders: Order[] = [
  { id: 1, product: "Notebook", status: "Pending" },
  { id: 2, product: "Desk lamp", status: "Packed" },
  { id: 3, product: "Travel mug", status: "Shipped" },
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

export function ExcelGridDemo() {
  const tableRef = useRef<HTMLDivElement>(null);
  useOutsideGridBlur(grid, tableRef);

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

    // Excel-like exit: commit the current cell, then select/focus the clicked cell.
    // This behavior belongs to the app; the package never commits on blur.
    event.preventDefault();

    void grid.commitEdit(editing.id).then((result) => {
      if (result.status === "committed" || result.status === "unchanged") {
        grid.selectCell({ rowId, columnId });
        window.setTimeout(() => target.focus(), 0);
      }
    });
  };

  return (
    <section className="demo" aria-labelledby="excel-demo-heading">
      <div className="demo-heading">
        <div>
          <p className="eyebrow">Playground · App-owned editors</p>
          <h2 id="excel-demo-heading">Excel-style input & select</h2>
        </div>
        <p className="hint">
          The text input and status select below are components in this app, not in
          <code>@zealakit/data-grid-react</code>. Click a cell, then press Enter/F2 or start typing;
          double-click also starts an edit. Clicking another cell commits the current edit and moves
          focus.
        </p>
      </div>

      <div ref={tableRef} className="table-wrap">
        <Grid
          grid={grid}
          as="table"
          rowCount={orders.length + 1}
          columnCount={columns.length}
          aria-label="Excel-style orders"
          aria-describedby="excel-grid-instructions"
          className="components-grid excel-grid"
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
              >
                {columns.map((column, columnIndex) => (
                  <GridCell<Order, number, string>
                    key={String(column.id)}
                    as="td"
                    columnId={column.id}
                    columnIndex={columnIndex + 1}
                    className="components-cell"
                    data-column-id={String(column.id)}
                    data-row-id={order.id}
                    data-testid={`excel-cell-${order.id}-${String(column.id)}`}
                  >
                    {({ value, active, selected, editing }) => (
                      <div
                        className={[
                          "components-cell-content",
                          "excel-cell-content",
                          active ? "is-active" : "",
                          selected ? "is-selected" : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        onDoubleClick={() => {
                          if (!editing) {
                            grid.beginEdit({
                              rowId: order.id,
                              columnId: column.id,
                            });
                          }
                        }}
                      >
                        {editing ? (
                          <GridEditor />
                        ) : (
                          <span className="components-value">{String(value)}</span>
                        )}
                      </div>
                    )}
                  </GridCell>
                ))}
              </GridRow>
            ))}
          </GridBody>
        </Grid>
      </div>

      <ul className="shortcuts" id="excel-grid-instructions">
        <li>
          <kbd>Click</kbd> select; <kbd>Double-click</kbd> edit the cell
        </li>
        <li>
          <kbd>Enter</kbd> commit the input; select commits when the value changes
        </li>
        <li>
          <kbd>Escape</kbd> cancel; <kbd>Tab</kbd> commit and move
        </li>
        <li>Click another cell to commit the active edit and move focus</li>
      </ul>
    </section>
  );
}
