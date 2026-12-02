<script lang="ts">
  import { onDestroy } from "svelte";
  import {
    DataGrid,
    createDataGrid,
    dataGridAnnouncements,
    dataGridHistory,
    dataGridState,
    downloadText,
    exportDataGridCsv,
  } from "@zealakit/datagrid-svelte";
  import type { DataGridColumn } from "@zealakit/datagrid-svelte";
  import "./styles.css";
  import { createOrders, type OrderRow, type OrderStatus } from "./data/orders.js";
  import { validateOrderField } from "./schemas/order-form-schema.js";

  type SvelteColumn = DataGridColumn<OrderRow, string, string> & {
    readonly header?: string;
    readonly editable?: boolean;
  };

  function applyOrderField(row: OrderRow, columnId: string, value: unknown): OrderRow {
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

  const columns: readonly SvelteColumn[] = [
    { id: "orderCode", header: "Order", getValue: (row) => row.orderCode, editable: false },
    { id: "customer", header: "Customer *", getValue: (row) => row.customer, editable: true },
    { id: "region", header: "Region", getValue: (row) => row.region, editable: true },
    { id: "status", header: "Status", getValue: (row) => row.status, editable: true },
    { id: "itemsCount", header: "Qty (1-500)", getValue: (row) => row.itemsCount, editable: true },
    {
      id: "unitPrice",
      header: "Unit Price",
      getValue: (row) => `$${row.unitPrice.toFixed(2)}`,
      editable: true,
    },
    { id: "orderDate", header: "Order Date", getValue: (row) => row.orderDate, editable: true },
    {
      id: "express",
      header: "Express",
      getValue: (row) => (row.express ? "Yes" : "No"),
      editable: false,
    },
    { id: "notes", header: "Notes", getValue: (row) => row.notes, editable: true },
  ];

  const initialRows = createOrders(150);
  let rowCount = $state<150 | 1000>(150);
  let rows = $state<readonly OrderRow[]>(initialRows);
  let validationMessage = $state<string | null>(null);
  let lastTimingMs = $state<number | null>(null);

  const grid = createDataGrid<OrderRow, string, string>({
    rows: initialRows,
    columns,
    getRowId: (row) => row.id,
    capabilities: {
      editable: true,
      selectable: true,
      rangeSelectable: true,
      clipboard: { copy: true, cut: true, paste: true },
    },
    history: { limit: 100, recordCommittedValues: true },
    validateEdit: ({ row, cell, value }) => {
      const result = validateOrderField(row, cell.columnId, value);
      lastTimingMs = result.durationMs;
      if (!result.ok) {
        validationMessage = `${cell.rowId} · ${cell.columnId}: ${result.message ?? "Invalid value"}`;
        return { valid: false, error: result.message ?? "Invalid value" };
      }
      validationMessage = null;
      return { valid: true };
    },
    commitEdit: ({ cell, value }) => {
      validationMessage = null;
      rows = rows.map((row) =>
        row.id === cell.rowId ? applyOrderField(row, cell.columnId, value) : row,
      );
      grid.updateView({ rows });
    },
    commitCellChanges: (changes) => {
      const byRow = new Map<string, (typeof changes)[number][]>();
      for (const change of changes) {
        const list = byRow.get(change.cell.rowId) ?? [];
        list.push(change);
        byRow.set(change.cell.rowId, list);
      }
      rows = rows.map((row) => {
        const rowChanges = byRow.get(row.id);
        if (!rowChanges) return row;
        let next = row;
        for (const change of rowChanges) {
          next = applyOrderField(next, change.cell.columnId, change.value);
        }
        return next;
      });
      grid.updateView({ rows });
    },
  });

  const gridState = dataGridState(grid);
  const history = dataGridHistory(grid);
  const { announce } = dataGridAnnouncements(grid);

  onDestroy(() => {
    grid.dispose();
  });

  function switchCount(next: 150 | 1000) {
    rowCount = next;
    validationMessage = null;
    rows = createOrders(next);
    grid.updateView({ rows });
    announce(`Loaded ${next} rows`);
  }
</script>

<main class="showcase-shell">
  <header class="showcase-header">
    <div>
      <h1 class="showcase-title">Zealakit Data Grid — Svelte 5 Showcase</h1>
      <p class="showcase-subtitle">
        Shared createDataGrid instance with Zod validation, virtualized scrolling, clipboard, and
        undo/redo.
      </p>
    </div>
  </header>

  <section class="showcase-card" aria-label="Svelte Orders Grid">
    <div class="showcase-toolbar">
      <div class="showcase-actions">
        <button
          type="button"
          class="showcase-btn {rowCount === 150 ? 'showcase-btn--primary' : ''}"
          onclick={() => switchCount(150)}
        >
          150 Rows
        </button>
        <button
          type="button"
          class="showcase-btn {rowCount === 1000 ? 'showcase-btn--primary' : ''}"
          onclick={() => switchCount(1000)}
        >
          1,000 Rows (Virtualized)
        </button>
        <button
          type="button"
          class="showcase-btn"
          disabled={!history.current.canUndo}
          onclick={() => void grid.undo()}
        >
          Undo ({history.current.undoDepth})
        </button>
        <button
          type="button"
          class="showcase-btn"
          disabled={!history.current.canRedo}
          onclick={() => void grid.redo()}
        >
          Redo ({history.current.redoDepth})
        </button>
        <button
          type="button"
          class="showcase-btn"
          onclick={() =>
            downloadText("zealagrid-svelte-orders.csv", exportDataGridCsv(grid, { bom: true }))}
        >
          Export CSV
        </button>
        <button type="button" class="showcase-btn" onclick={() => switchCount(rowCount)}>
          Reset
        </button>
      </div>

      <div class="showcase-status-bar" aria-live="polite">
        <span>Rows: <code>{rows.length.toLocaleString()}</code></span>
        <span>
          Active:
          <code>
            {gridState.current.activeCell
              ? `${gridState.current.activeCell.rowId} · ${gridState.current.activeCell.columnId}`
              : "none"}
          </code>
        </span>
        <span>
          Last Zod:
          <code>{lastTimingMs !== null ? `${lastTimingMs.toFixed(2)} ms` : "—"}</code>
        </span>
      </div>

      <div class="showcase-error-slot" aria-live="polite">
        {#if validationMessage}
          <div class="showcase-error-banner">Zod error: {validationMessage}</div>
        {/if}
      </div>
    </div>

    <div class="showcase-grid-scroll">
      <DataGrid
        instance={grid}
        columns={columns as never}
        virtualize={true}
        maxHeight={480}
        ariaLabel="Orders spreadsheet"
      />
    </div>
  </section>
</main>
