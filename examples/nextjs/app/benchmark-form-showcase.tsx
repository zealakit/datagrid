"use client";

import { useCallback, useId, useMemo, useRef, useState } from "react";
import {
  DataGrid,
  downloadText,
  exportDataGridCsv,
  useDataGridCellError,
  useDataGridEditorFocusTarget,
  useDataGridHistory,
  useDataGridState,
} from "@zealakit/datagrid-react";
import type {
  DataGrid as DataGridInstance,
  DataGridCellChange,
  DataGridColumnEditorProps,
  DataGridColumns,
  DataGridFeatures,
} from "@zealakit/datagrid-react";
import { createOrders, type OrderRow, type OrderStatus } from "./data/orders";
import {
  ORDER_REGION_VALUES,
  ORDER_STATUS_VALUES,
  validateOrderField,
} from "./schemas/order-form-schema";

function applyValidatedField(row: OrderRow, columnId: string, value: unknown): OrderRow {
  switch (columnId) {
    case "customer":
      return { ...row, customer: String(value ?? "").trim() };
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

/**
 * Custom Zod-aware text editor. Shows live schema feedback while keeping the
 * user's draft intact on validation errors and respecting `registerFocusTarget`.
 */
function ZodTextEditor({
  row,
  column,
  value,
  setValue,
  commit,
  cancel,
  registerFocusTarget,
  a11y,
  error,
}: DataGridColumnEditorProps<OrderRow, string>) {
  const inputRef = useRef<HTMLInputElement>(null);
  const liveErrorId = useId();
  useDataGridEditorFocusTarget(inputRef, registerFocusTarget);

  const liveCheck = validateOrderField(row, column.id, value);
  const displayedError = error !== null ? String(error) : liveCheck.ok ? null : liveCheck.message;
  const describedBy = [
    a11y.editorProps["aria-describedby"],
    displayedError ? liveErrorId : undefined,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="zod-editor-wrap">
      <input
        ref={inputRef}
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
        aria-invalid={displayedError ? true : a11y.editorProps["aria-invalid"]}
        aria-busy={a11y.editorProps["aria-busy"]}
        aria-describedby={describedBy || undefined}
      />
      {displayedError && (
        <span id={liveErrorId} className="zod-editor-error" role="alert">
          {displayedError}
        </span>
      )}
    </div>
  );
}

/**
 * Custom Zod-aware numeric editor. Preserves raw string draft while typing so
 * invalid numbers never silently coerce or wipe user input before commit.
 */
function ZodNumberEditor({
  row,
  column,
  value,
  setValue,
  commit,
  cancel,
  registerFocusTarget,
  a11y,
  error,
}: DataGridColumnEditorProps<OrderRow, number>) {
  const inputRef = useRef<HTMLInputElement>(null);
  const liveErrorId = useId();
  useDataGridEditorFocusTarget(inputRef, registerFocusTarget);

  const liveCheck = validateOrderField(row, column.id, value);
  const displayedError = error !== null ? String(error) : liveCheck.ok ? null : liveCheck.message;
  const describedBy = [
    a11y.editorProps["aria-describedby"],
    displayedError ? liveErrorId : undefined,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="zod-editor-wrap">
      <input
        ref={inputRef}
        type="number"
        step="any"
        value={value === null || value === undefined ? "" : String(value)}
        onChange={(event) => {
          const raw = event.target.value;
          setValue((raw === "" ? Number.NaN : Number(raw)) as number);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            void commit();
          } else if (event.key === "Escape") {
            event.preventDefault();
            cancel();
          }
        }}
        aria-invalid={displayedError ? true : a11y.editorProps["aria-invalid"]}
        aria-busy={a11y.editorProps["aria-busy"]}
        aria-describedby={describedBy || undefined}
      />
      {displayedError && (
        <span id={liveErrorId} className="zod-editor-error" role="alert">
          {displayedError}
        </span>
      )}
    </div>
  );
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

function BenchmarkErrorSlot({
  grid,
  cell,
}: {
  readonly grid: DataGridInstance<OrderRow, string, string>;
  readonly cell: { readonly rowId: string; readonly columnId: string } | null;
}) {
  if (!cell) {
    return <div className="showcase-error-slot" aria-live="polite" />;
  }

  return <BenchmarkErrorContent grid={grid} cell={cell} />;
}

function BenchmarkErrorContent({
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
          Active cell Zod error ({cell.rowId} · {cell.columnId}): {message}
        </div>
      )}
    </div>
  );
}

function BenchmarkInspector({
  grid,
  rowCount,
  lastTimingMs,
  errorCount,
  renderCount,
  onBatchEdit,
}: {
  readonly grid: DataGridInstance<OrderRow, string, string>;
  readonly rowCount: number;
  readonly lastTimingMs: number | null;
  readonly errorCount: number;
  readonly renderCount: number;
  readonly onBatchEdit: () => void;
}) {
  const state = useDataGridState(grid);
  const history = useDataGridHistory(grid);

  const handleExport = useCallback(() => {
    downloadText("zealagrid-1k-orders.csv", exportDataGridCsv(grid, { bom: true }));
  }, [grid]);

  return (
    <>
      <div className="showcase-actions">
        <button type="button" className="showcase-btn" onClick={onBatchEdit}>
          Batch Update 50 Rows
        </button>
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
        <button type="button" className="showcase-btn" onClick={handleExport}>
          Export CSV
        </button>
      </div>

      <div className="showcase-status-bar" aria-live="polite">
        <span>
          Rows: <code>{rowCount.toLocaleString()}</code> (Virtualized)
        </span>
        <span>
          Last Zod + Commit:{" "}
          <code>{lastTimingMs !== null ? `${lastTimingMs.toFixed(2)} ms` : "—"}</code>
        </span>
        <span>
          Rejected Edits: <code>{errorCount}</code>
        </span>
        <span>
          Host Renders: <code>{renderCount}</code>
        </span>
        <span>
          Active:{" "}
          <code>
            {state.activeCell ? `${state.activeCell.rowId} · ${state.activeCell.columnId}` : "none"}
          </code>
        </span>
      </div>

      <BenchmarkErrorSlot grid={grid} cell={state.activeCell} />
    </>
  );
}

/**
 * Benchmark & Zod Form-in-Cell showcase (~1,000–2,500 rows).
 * Uses `features.virtualization` so only visible rows mount, keeping non-editing
 * cells lightweight while active cells mount Zod-validated form editors.
 */
export function BenchmarkFormShowcase() {
  const [targetCount, setTargetCount] = useState<1000 | 2500>(1000);
  const [rows, setRows] = useState<readonly OrderRow[]>(() => createOrders(1000));
  const [gridInstance, setGridInstance] = useState<DataGridInstance<
    OrderRow,
    string,
    string
  > | null>(null);
  const [lastTimingMs, setLastTimingMs] = useState<number | null>(null);
  const [rejectedCount, setRejectedCount] = useState(0);

  const renderCountRef = useRef(0);
  renderCountRef.current += 1;

  const getRowId = useCallback((row: OrderRow) => row.id, []);

  const runZodValidation = useCallback(
    (row: OrderRow, columnId: string, candidateValue: unknown) => {
      const result = validateOrderField(row, columnId, candidateValue);
      setLastTimingMs(result.durationMs);
      if (!result.ok) {
        setRejectedCount((c) => c + 1);
        return result.message ?? "Invalid value.";
      }
      return true;
    },
    [],
  );

  const handleCellChange = useCallback((change: DataGridCellChange<OrderRow, string, string>) => {
    const start = performance.now();
    setRows((current) =>
      current.map((row) =>
        row.id === change.cell.rowId
          ? applyValidatedField(row, change.cell.columnId, change.value)
          : row,
      ),
    );
    setLastTimingMs(performance.now() - start);
  }, []);

  const handleCellsChange = useCallback(
    (changes: readonly DataGridCellChange<OrderRow, string, string>[]) => {
      const start = performance.now();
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
            next = applyValidatedField(next, change.cell.columnId, change.value);
          }
          return next;
        }),
      );
      setLastTimingMs(performance.now() - start);
    },
    [],
  );

  // Lightweight inline toggle for boolean cells without heavy per-row input trees.
  const handleToggleExpress = useCallback(
    (row: OrderRow) => {
      const nextExpress = !row.express;
      const check = validateOrderField(row, "express", nextExpress);
      setLastTimingMs(check.durationMs);

      if (!check.ok) {
        setRejectedCount((c) => c + 1);
        return;
      }

      if (gridInstance) {
        void gridInstance.transaction(
          (tx) => {
            tx.set({ rowId: row.id, columnId: "express" }, nextExpress);
          },
          { label: "Toggle Express" },
        );
      } else {
        setRows((current) =>
          current.map((item) => (item.id === row.id ? { ...item, express: nextExpress } : item)),
        );
      }
    },
    [gridInstance],
  );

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
          header: "Customer *",
          accessorKey: "customer",
          type: "text",
          width: 165,
          editable: true,
          editor: ZodTextEditor,
          validate: ({ row, columnId, value }) => runZodValidation(row, columnId, value),
        },
        {
          id: "region",
          header: "Region",
          accessorKey: "region",
          type: "select",
          options: ORDER_REGION_VALUES,
          width: 112,
          editable: true,
          validate: ({ row, columnId, value }) => runZodValidation(row, columnId, value),
        },
        {
          id: "status",
          header: "Status",
          accessorKey: "status",
          type: "select",
          options: ORDER_STATUS_VALUES,
          width: 120,
          editable: true,
          validate: ({ row, columnId, value }) => runZodValidation(row, columnId, value),
          cell: ({ value }) => (
            <span className={`status-badge status-badge--${value}`}>{value}</span>
          ),
        },
        {
          id: "itemsCount",
          header: "Qty (1-500)",
          accessorKey: "itemsCount",
          type: "number",
          width: 100,
          editable: true,
          editor: ZodNumberEditor,
          validate: ({ row, columnId, value }) => runZodValidation(row, columnId, value),
        },
        {
          id: "unitPrice",
          header: "Price (>0)",
          accessorKey: "unitPrice",
          type: "number",
          width: 105,
          editable: true,
          editor: ZodNumberEditor,
          formatValue: (value) => `$${Number(value).toFixed(2)}`,
          validate: ({ row, columnId, value }) => runZodValidation(row, columnId, value),
        },
        {
          id: "orderDate",
          header: "Date",
          accessorKey: "orderDate",
          type: "date",
          width: 120,
          editable: true,
          validate: ({ row, columnId, value }) => runZodValidation(row, columnId, value),
        },
        {
          id: "express",
          header: "Express",
          accessorKey: "express",
          type: "boolean",
          width: 88,
          editable: true,
          cell: ({ row, value }) => (
            <label className="zod-inline-toggle">
              <input
                type="checkbox"
                checked={Boolean(value)}
                onChange={() => handleToggleExpress(row)}
                aria-label={`Express shipping for ${row.orderCode}`}
              />
              <span>{value ? "Yes" : "No"}</span>
            </label>
          ),
        },
        {
          id: "notes",
          header: "Notes",
          accessorKey: "notes",
          type: "text",
          width: 190,
          editable: true,
          editor: ZodTextEditor,
          validate: ({ row, columnId, value }) => runZodValidation(row, columnId, value),
        },
      ] satisfies DataGridColumns<OrderRow>,
    [handleToggleExpress, runZodValidation],
  );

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
      virtualization: { height: 480, overscan: 5 },
    }),
    [],
  );

  const handleSwitchCount = useCallback((nextCount: 1000 | 2500) => {
    setTargetCount(nextCount);
    setRows(createOrders(nextCount));
    setRejectedCount(0);
    setLastTimingMs(null);
  }, []);

  const handleBatchEdit = useCallback(() => {
    if (!gridInstance) return;
    const start = performance.now();
    const targetRows = rows.slice(0, 50);
    void gridInstance
      .transaction(
        (tx) => {
          for (const row of targetRows) {
            tx.set({ rowId: row.id, columnId: "itemsCount" }, (row.itemsCount % 200) + 1);
          }
        },
        { label: "Batch Update 50 Rows" },
      )
      .then(() => {
        setLastTimingMs(performance.now() - start);
      });
  }, [gridInstance, rows]);

  return (
    <section className="showcase-card" aria-label="1k-Row Benchmark and Zod Form Showcase">
      <div className="showcase-toolbar">
        <div className="showcase-actions">
          <button
            type="button"
            className={`showcase-btn ${targetCount === 1000 ? "showcase-btn--primary" : ""}`}
            onClick={() => handleSwitchCount(1000)}
          >
            1,000 Rows
          </button>
          <button
            type="button"
            className={`showcase-btn ${targetCount === 2500 ? "showcase-btn--primary" : ""}`}
            onClick={() => handleSwitchCount(2500)}
          >
            2,500 Rows
          </button>
          <button
            type="button"
            className="showcase-btn"
            onClick={() => handleSwitchCount(targetCount)}
          >
            Reset / Seed
          </button>
        </div>

        {gridInstance && (
          <BenchmarkInspector
            grid={gridInstance}
            rowCount={rows.length}
            lastTimingMs={lastTimingMs}
            errorCount={rejectedCount}
            renderCount={renderCountRef.current}
            onBatchEdit={handleBatchEdit}
          />
        )}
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
          aria-label="1,000-row Zod-validated orders benchmark"
        />
      </div>
    </section>
  );
}
