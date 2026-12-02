"use client";

import { useCallback, useMemo, useState } from "react";
import {
  DataGrid,
  dataGridMessagesEn,
  dataGridMessagesVi,
  downloadText,
  exportDataGridCsv,
  printDataGrid,
  useDataGridCellError,
  useDataGridHistory,
  useDataGridState,
} from "@zealakit/datagrid-react";
import type {
  DataGrid as DataGridInstance,
  DataGridCellChange,
  DataGridColumns,
  DataGridFeatures,
} from "@zealakit/datagrid-react";
import { createOrders, type OrderRow, type OrderStatus } from "./data/orders";

const STATUS_OPTIONS: readonly { readonly value: OrderStatus; readonly label: string }[] = [
  { value: "pending", label: "Pending" },
  { value: "processing", label: "Processing" },
  { value: "shipped", label: "Shipped" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
];

const REGION_OPTIONS = ["APAC-VN", "APAC-SG", "NA-West", "NA-East", "EU-Central"] as const;

function applyOrderChange(row: OrderRow, columnId: string, value: unknown): OrderRow {
  switch (columnId) {
    case "customer":
      return { ...row, customer: String(value ?? "") };
    case "region":
      return { ...row, region: String(value ?? "APAC-VN") };
    case "status":
      return { ...row, status: (value as OrderStatus) ?? "pending" };
    case "itemsCount":
      return { ...row, itemsCount: Number(value ?? 1) };
    case "unitPrice":
      return { ...row, unitPrice: Number(value ?? 0) };
    case "orderDate":
      return { ...row, orderDate: String(value ?? "2026-01-01") };
    case "express":
      return { ...row, express: Boolean(value) };
    case "notes":
      return { ...row, notes: String(value ?? "") };
    default:
      return row;
  }
}

function formatCellError(error: unknown): string | null {
  if (error === undefined || error === null) {
    return null;
  }
  if (typeof error === "string") {
    return error.trim().length > 0 ? error : null;
  }
  if (typeof error === "object" && "message" in error && typeof error.message === "string") {
    return error.message.trim().length > 0 ? error.message : null;
  }
  const text = String(error).trim();
  return text.length > 0 ? text : null;
}

function ActiveCellErrorSlot({
  grid,
  cell,
}: {
  readonly grid: DataGridInstance<OrderRow, string, string>;
  readonly cell: { readonly rowId: string; readonly columnId: string } | null;
}) {
  if (!cell) {
    return <div className="showcase-error-slot" aria-live="polite" />;
  }

  return <ActiveCellErrorContent grid={grid} cell={cell} />;
}

function ActiveCellErrorContent({
  grid,
  cell,
}: {
  readonly grid: DataGridInstance<OrderRow, string, string>;
  readonly cell: { readonly rowId: string; readonly columnId: string };
}) {
  const rawError = useDataGridCellError(grid, cell);
  const message = formatCellError(rawError);

  return (
    <div className="showcase-error-slot" aria-live="polite">
      {message && (
        <div className="showcase-error-banner">
          Validation error ({cell.rowId} · {cell.columnId}): {message}
        </div>
      )}
    </div>
  );
}

function GridInspectorBar({ grid }: { readonly grid: DataGridInstance<OrderRow, string, string> }) {
  const state = useDataGridState(grid);
  const history = useDataGridHistory(grid);

  const handleExportCsv = useCallback(() => {
    const csv = exportDataGridCsv(grid, { bom: true });
    downloadText("zealagrid-orders.csv", csv);
  }, [grid]);

  const handlePrint = useCallback(() => {
    printDataGrid(grid, { title: "Zealagrid Orders Export" });
  }, [grid]);

  return (
    <>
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
        <button type="button" className="showcase-btn" onClick={handleExportCsv}>
          Export CSV
        </button>
        <button type="button" className="showcase-btn" onClick={handlePrint}>
          Print Table
        </button>
      </div>

      <div className="showcase-status-bar" aria-live="polite">
        <span>
          Active:{" "}
          <code>
            {state.activeCell ? `${state.activeCell.rowId} · ${state.activeCell.columnId}` : "none"}
          </code>
        </span>
        <span>
          Range:{" "}
          <code>
            {state.range
              ? `${state.range.anchor.rowId}:${state.range.anchor.columnId} → ${state.range.focus.rowId}:${state.range.focus.columnId}`
              : "none"}
          </code>
        </span>
        <span>
          Editing:{" "}
          <code>
            {state.editing ? `${state.editing.cell.columnId} (${state.editing.status})` : "idle"}
          </code>
        </span>
        <span>
          State v<code>{state.version}</code>
        </span>
      </div>

      <ActiveCellErrorSlot grid={grid} cell={state.activeCell} />
    </>
  );
}

/**
 * Managed Prebuilt <DataGrid> showcase.
 *
 * Key performance & stability rules demonstrated here:
 * - `columns`, `features`, `getRowId`, and writers are memoized so React
 *   re-renders never cause `columns-identity-churn` warnings or unintended
 *   instance recreation.
 */
export function PrebuiltShowcase() {
  const [largeDataset, setLargeDataset] = useState(false);
  const [paginate, setPaginate] = useState(true);
  const [locale, setLocale] = useState<"en" | "vi">("en");
  const [rows, setRows] = useState<readonly OrderRow[]>(() => createOrders(150));
  const [gridInstance, setGridInstance] = useState<DataGridInstance<
    OrderRow,
    string,
    string
  > | null>(null);

  const getRowId = useCallback((row: OrderRow) => row.id, []);

  // Memoized columns prevent `columns-identity-churn` warnings on re-render.
  const columns = useMemo(
    () =>
      [
        {
          id: "orderCode",
          header: "Order",
          accessorKey: "orderCode",
          type: "text",
          width: 96,
          editable: false,
        },
        {
          id: "customer",
          header: "Customer",
          accessorKey: "customer",
          type: "text",
          width: 150,
          editable: true,
          validate: ({ value }) => {
            if (!value || String(value).trim().length < 2) {
              return "Customer name must be at least 2 characters.";
            }
            return true;
          },
        },
        {
          id: "region",
          header: "Region",
          accessorKey: "region",
          type: "select",
          options: REGION_OPTIONS,
          width: 108,
          editable: true,
        },
        {
          id: "status",
          header: "Status",
          accessorKey: "status",
          type: "select",
          options: STATUS_OPTIONS,
          width: 116,
          editable: true,
          cell: ({ value }) => (
            <span className={`status-badge status-badge--${value}`}>{value}</span>
          ),
        },
        {
          id: "itemsCount",
          header: "Qty",
          accessorKey: "itemsCount",
          type: "number",
          width: 74,
          editable: true,
          validate: ({ value }) => {
            const num = Number(value);
            if (!Number.isInteger(num) || num < 1 || num > 500) {
              return "Qty must be an integer between 1 and 500.";
            }
            return true;
          },
        },
        {
          id: "unitPrice",
          header: "Unit Price",
          accessorKey: "unitPrice",
          type: "number",
          width: 100,
          editable: true,
          formatValue: (value) => `$${Number(value).toFixed(2)}`,
          validate: ({ value }) => (Number(value) >= 0 ? true : "Price cannot be negative."),
        },
        {
          id: "total",
          header: "Total",
          type: "number",
          width: 100,
          editable: false,
          getValue: (row) => Math.round(row.itemsCount * row.unitPrice * 100) / 100,
          formatValue: (value) => `$${Number(value).toFixed(2)}`,
        },
        {
          id: "orderDate",
          header: "Order Date",
          accessorKey: "orderDate",
          type: "date",
          width: 118,
          editable: true,
        },
        {
          id: "express",
          header: "Express",
          accessorKey: "express",
          type: "boolean",
          width: 82,
          editable: true,
        },
        {
          id: "notes",
          header: "Notes",
          accessorKey: "notes",
          type: "text",
          width: 180,
          editable: true,
        },
      ] satisfies DataGridColumns<OrderRow>,
    [],
  );

  // Memoize `features` so capability-backed modules are not recreated on unrelated state updates.
  const features = useMemo<DataGridFeatures>(
    () => ({
      selection: "range",
      editing: true,
      clipboard: true,
      history: { limit: 100 },
      fillHandle: { mode: "series" },
      columnResizing: true,
      rowResizing: true,
      rowHeaders: true,
      sorting: { multi: true },
      filtering: true,
      columns: true,
      rowSelection: "multiple",
      pagination: paginate ? { pageSize: 25 } : false,
    }),
    [paginate],
  );

  const handleCellChange = useCallback((change: DataGridCellChange<OrderRow, string, string>) => {
    setRows((current) =>
      current.map((row) =>
        row.id === change.cell.rowId
          ? applyOrderChange(row, change.cell.columnId, change.value)
          : row,
      ),
    );
  }, []);

  const handleCellsChange = useCallback(
    (changes: readonly DataGridCellChange<OrderRow, string, string>[]) => {
      const byRow = new Map<string, DataGridCellChange<OrderRow, string, string>[]>();
      for (const change of changes) {
        const list = byRow.get(change.cell.rowId) ?? [];
        list.push(change);
        byRow.set(change.cell.rowId, list);
      }

      setRows((current) =>
        current.map((row) => {
          const rowChanges = byRow.get(row.id);
          if (!rowChanges) return row;
          let next = row;
          for (const change of rowChanges) {
            next = applyOrderChange(next, change.cell.columnId, change.value);
          }
          return next;
        }),
      );
    },
    [],
  );

  const handleToggleDataset = useCallback(() => {
    setLargeDataset((prev) => {
      const next = !prev;
      setRows(createOrders(next ? 1500 : 150));
      if (next) {
        // Turn off pagination so all 1,500 rows hit Prebuilt's >1,000-row auto-virtualizer.
        setPaginate(false);
      }
      return next;
    });
  }, []);

  const handleReset = useCallback(() => {
    setRows(createOrders(largeDataset ? 1500 : 150));
  }, [largeDataset]);

  return (
    <section className="showcase-card" aria-label="Prebuilt DataGrid Showcase">
      <div className="showcase-toolbar">
        <div className="showcase-actions">
          <button
            type="button"
            className="showcase-btn showcase-btn--primary"
            onClick={handleToggleDataset}
          >
            {largeDataset ? "Switch to 150 rows" : "Test 1,500 rows (Auto-Virtualize)"}
          </button>
          <button
            type="button"
            className="showcase-btn"
            onClick={() => setPaginate((p) => !p)}
            disabled={largeDataset}
          >
            Pagination: {paginate ? "On (25/page)" : "Off"}
          </button>
          <button
            type="button"
            className="showcase-btn"
            onClick={() => setLocale((l) => (l === "en" ? "vi" : "en"))}
          >
            Locale: {locale.toUpperCase()}
          </button>
          <button type="button" className="showcase-btn" onClick={handleReset}>
            Reset Data
          </button>
        </div>

        {gridInstance && <GridInspectorBar grid={gridInstance} />}
      </div>

      <div className="showcase-grid-scroll">
        <DataGrid
          rows={rows}
          columns={columns}
          getRowId={getRowId}
          features={features}
          onCellChange={handleCellChange}
          onCellsChange={handleCellsChange}
          onGridReady={setGridInstance}
          defaultActiveCell="first"
          messages={locale === "vi" ? dataGridMessagesVi : dataGridMessagesEn}
          aria-label="Orders spreadsheet"
        />
      </div>
    </section>
  );
}
