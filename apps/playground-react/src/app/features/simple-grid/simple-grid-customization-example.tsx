import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import { DataGrid, useDataGridSelection } from "@zealakit/datagrid-react";
import type {
  DataGrid as DataGridInstance,
  DataGridCellChange,
  DataGridColumnEditorProps,
  DataGridColumns,
} from "@zealakit/datagrid-react";

type Shipment = {
  id: number;
  customer: string;
  status: "Ready" | "Hold" | "Shipped";
  value: number;
  notes: string;
};

const SHIPMENTS: readonly Shipment[] = [
  { id: 1, customer: "Northwind", status: "Ready", value: 1280, notes: "Priority dock" },
  { id: 2, customer: "Contoso", status: "Hold", value: 760, notes: "Awaiting customs" },
  { id: 3, customer: "Fabrikam", status: "Shipped", value: 2140, notes: "Tracked" },
  { id: 4, customer: "Adventure Works", status: "Ready", value: 540, notes: "Split shipment" },
];

function NotesEditor(props: DataGridColumnEditorProps<Shipment, string>): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  const { value, setValue, commit, cancel, registerFocusTarget, a11y } = props;

  useEffect(() => {
    registerFocusTarget(inputRef.current);

    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <input
      {...a11y.editorProps}
      ref={inputRef}
      className="simple-custom-editor"
      aria-label="Custom notes editor"
      value={value}
      onChange={(event) => setValue(event.target.value)}
      onKeyDown={(event) => {
        if (event.key !== "Tab") {
          event.stopPropagation();
        }

        if (event.key === "Enter") {
          event.preventDefault();
          void commit();
        } else if (event.key === "Escape") {
          event.preventDefault();
          cancel();
        }
      }}
    />
  );
}

const columns = [
  {
    id: "customer",
    accessorKey: "customer",
    type: "text",
    editable: true,
    header: () => (
      <span className="simple-custom-header">
        Customer <small>account</small>
      </span>
    ),
    headerProps: {
      className: "simple-custom-header-cell",
      "data-column": "customer",
    },
    cellProps: ({ row, selected, active }) => ({
      ...(selected
        ? { className: "simple-custom-cell--selected" }
        : active
          ? { className: "simple-custom-cell--active" }
          : {}),
      "data-customer": row.customer,
      "aria-label": `Customer ${row.customer}`,
    }),
  },
  {
    id: "status",
    accessorKey: "status",
    type: "select",
    options: ["Ready", "Hold", "Shipped"] as const,
    editable: true,
    header: "Status",
    cell: ({ value }) => (
      <span className={`shipment-status shipment-status--${String(value).toLowerCase()}`}>
        {value}
      </span>
    ),
    cellProps: ({ value, selected }) => ({
      "data-status": String(value),
      "data-selected": selected ? "yes" : "no",
    }),
  },
  {
    id: "value",
    accessorKey: "value",
    type: "number",
    header: "Value",
    formatValue: (value) => `$${value.toLocaleString("en-US")}`,
  },
  {
    id: "notes",
    accessorKey: "notes",
    type: "text",
    editable: true,
    header: "Notes",
    editor: NotesEditor,
  },
] satisfies DataGridColumns<Shipment>;

function applyShipmentChange(
  rows: readonly Shipment[],
  change: DataGridCellChange<Shipment, number, string>,
): readonly Shipment[] {
  return rows.map((row) => {
    if (row.id !== change.cell.rowId) {
      return row;
    }

    switch (change.cell.columnId) {
      case "customer":
        return typeof change.value === "string" ? { ...row, customer: change.value } : row;
      case "status":
        return change.value === "Ready" || change.value === "Hold" || change.value === "Shipped"
          ? { ...row, status: change.value }
          : row;
      case "value":
        return typeof change.value === "number" ? { ...row, value: change.value } : row;
      case "notes":
        return typeof change.value === "string" ? { ...row, notes: change.value } : row;
      default:
        return row;
    }
  });
}

function SelectionSummary({
  grid,
}: {
  readonly grid: DataGridInstance<Shipment, number, string>;
}): ReactElement {
  const selection = useDataGridSelection(grid);
  const active = selection.activeCell;
  const range = selection.range;

  return (
    <span data-testid="simple-customization-selection">
      {active ? `${active.rowId}/${active.columnId}` : "none"}
      {range ? ` · ${range.anchor.rowId}→${range.focus.rowId}` : ""}
    </span>
  );
}

export function SimpleGridCustomizationDemo(): ReactElement {
  const [rows, setRows] = useState<readonly Shipment[]>(SHIPMENTS);
  const [grid, setGrid] = useState<DataGridInstance<Shipment, number, string> | null>(null);
  const handleChange = useCallback((change: DataGridCellChange<Shipment, number, string>) => {
    setRows((current) => applyShipmentChange(current, change));
  }, []);

  return (
    <section className="demo" aria-labelledby="simple-customization-heading">
      <div className="demo-heading">
        <div>
          <p className="eyebrow">Prebuilt Components · Rendering customization</p>
          <h2 id="simple-customization-heading">Cells, headers, rows, and editors</h2>
        </div>
        <p className="hint">
          Custom content replaces the default cell/header body while the grid keeps identity,
          selection, focus, and resize interactions. Row and cell props are merged without
          overriding required ARIA or handlers.
        </p>
      </div>

      <div className="status" aria-live="polite">
        <span>
          Active: <strong>{grid ? <SelectionSummary grid={grid} /> : "starting"}</strong>
        </span>
        <span>Advanced selection hook · custom notes editor · custom row header</span>
      </div>

      <div className="table-wrap">
        <DataGrid
          rows={rows}
          columns={columns}
          getRowId={(row) => row.id}
          features={{ selection: "range", columnResizing: true, rowResizing: true }}
          onCellChange={handleChange}
          onGridReady={setGrid}
          rowProps={({ row, rowIndex }) => ({
            className:
              rowIndex % 2 === 0 ? "simple-custom-row" : "simple-custom-row simple-custom-row--odd",
            "data-shipment-status": row.status,
            ...(row.status === "Hold"
              ? { style: { backgroundColor: "rgba(180, 83, 9, 0.08)" } }
              : {}),
          })}
          getRowHeader={({ rowId, label }) => (
            <span className="simple-custom-row-heading">
              {String(rowId).padStart(2, "0")} · {label ?? ""}
            </span>
          )}
          defaultActiveCell="first"
          aria-label="Customization shipments"
          data-testid="simple-customization-grid"
        />
      </div>

      <p className="hint simple-grid-note">
        Column <code>cell</code>, <code>header</code>, <code>cellProps</code>, and{" "}
        <code>headerProps</code> handle per-column customization. <code>rowProps</code> and{" "}
        <code>getRowHeader</code> handle grid-level row composition. The same instance remains
        available through <code>onGridReady</code> for Advanced hooks.
      </p>
    </section>
  );
}
