<script lang="ts">
  import { onDestroy } from "svelte";
  import {
    DataGrid,
    DataGridEditor,
    Grid,
    GridBody,
    GridCell,
    GridColumnHeader,
    GridColumnResizeHandle,
    GridHeader,
    GridHeaderRow,
    GridRow,
    createDataGrid,
    dataGridAnnouncements,
    dataGridColumnIds,
    dataGridHistory,
    dataGridMessagesEn,
    dataGridMessagesVi,
    dataGridRowIds,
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

  type ShowcaseMode = "prebuilt" | "headless" | "benchmark";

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

  const COLUMN_TITLES: Readonly<Record<string, string>> = {
    orderCode: "Order",
    customer: "Customer *",
    region: "Region",
    status: "Status",
    itemsCount: "Qty (1-500)",
    unitPrice: "Unit Price",
    orderDate: "Order Date",
    express: "Express",
    notes: "Notes",
  };

  let mode = $state<ShowcaseMode>("prebuilt");
  let prebuiltCount = $state<150 | 1000>(150);
  let benchmarkCount = $state<1000 | 2500>(1000);
  let locale = $state<"en" | "vi">("en");

  const initialRows = createOrders(150);
  let rows = $state<readonly OrderRow[]>(initialRows);
  let validationMessage = $state<string | null>(null);
  let lastTimingMs = $state<number | null>(null);
  let rejectedCount = $state(0);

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
    isCellEditable: ({ columnId }) => columnId !== "orderCode" && columnId !== "express",
    history: { limit: 100, recordCommittedValues: true },
    validateEdit: ({ row, cell, value }) => {
      const result = validateOrderField(row, cell.columnId, value);
      lastTimingMs = result.durationMs;
      if (!result.ok) {
        rejectedCount += 1;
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
      const start = performance.now();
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
      lastTimingMs = performance.now() - start;
    },
  });

  const gridState = dataGridState(grid);
  const history = dataGridHistory(grid);
  const rowIds = dataGridRowIds(grid);
  const columnIds = dataGridColumnIds(grid);
  const announcements = dataGridAnnouncements(grid);

  onDestroy(() => {
    announcements.dispose();
    grid.dispose();
  });

  function loadDataset(count: number) {
    validationMessage = null;
    rejectedCount = 0;
    lastTimingMs = null;
    rows = createOrders(count);
    grid.updateView({ rows });
    announcements.announce(`Loaded ${count} rows`);
  }

  function switchTab(nextMode: ShowcaseMode) {
    mode = nextMode;
    if (nextMode === "prebuilt") {
      loadDataset(prebuiltCount);
    } else if (nextMode === "headless") {
      loadDataset(30);
    } else {
      loadDataset(benchmarkCount);
    }
  }

  function runBatchEdit() {
    const start = performance.now();
    const targetRows = rows.slice(0, 50);
    void grid
      .transaction(
        (tx) => {
          for (const row of targetRows) {
            tx.set({ rowId: row.id, columnId: "itemsCount" }, (row.itemsCount % 200) + 1);
          }
        },
        { label: "Batch Update 50 Rows" },
      )
      .then(() => {
        lastTimingMs = performance.now() - start;
      });
  }
</script>

<main class="showcase-shell">
  <header class="showcase-header">
    <div>
      <h1 class="showcase-title">Zealakit Data Grid — Svelte 5 Showcase</h1>
      <p class="showcase-subtitle">
        Headless spreadsheet grid with stable cell identity, explicit editing, clipboard, undo/redo,
        and Zod validation.
      </p>
    </div>

    <div class="showcase-tabs" role="tablist" aria-label="API Layer Showcase">
      <button
        type="button"
        role="tab"
        class="showcase-tab"
        aria-selected={mode === "prebuilt"}
        onclick={() => switchTab("prebuilt")}
      >
        Prebuilt &lt;DataGrid&gt;
      </button>
      <button
        type="button"
        role="tab"
        class="showcase-tab"
        aria-selected={mode === "headless"}
        onclick={() => switchTab("headless")}
      >
        Base &lt;Grid*&gt; + Runes
      </button>
      <button
        type="button"
        role="tab"
        class="showcase-tab"
        aria-selected={mode === "benchmark"}
        onclick={() => switchTab("benchmark")}
      >
        Benchmark &amp; Zod Form (1k+)
      </button>
    </div>
  </header>

  <section class="showcase-card" aria-label="Svelte Orders Grid">
    <div class="showcase-toolbar">
      <div class="showcase-actions">
        {#if mode === "prebuilt"}
          <button
            type="button"
            class="showcase-btn {prebuiltCount === 150 ? 'showcase-btn--primary' : ''}"
            onclick={() => {
              prebuiltCount = 150;
              loadDataset(150);
            }}
          >
            150 Rows
          </button>
          <button
            type="button"
            class="showcase-btn {prebuiltCount === 1000 ? 'showcase-btn--primary' : ''}"
            onclick={() => {
              prebuiltCount = 1000;
              loadDataset(1000);
            }}
          >
            1,000 Rows (Virtualized)
          </button>
          <button
            type="button"
            class="showcase-btn"
            onclick={() => (locale = locale === "en" ? "vi" : "en")}
          >
            Locale: {locale.toUpperCase()}
          </button>
        {:else if mode === "benchmark"}
          <button
            type="button"
            class="showcase-btn {benchmarkCount === 1000 ? 'showcase-btn--primary' : ''}"
            onclick={() => {
              benchmarkCount = 1000;
              loadDataset(1000);
            }}
          >
            1,000 Rows
          </button>
          <button
            type="button"
            class="showcase-btn {benchmarkCount === 2500 ? 'showcase-btn--primary' : ''}"
            onclick={() => {
              benchmarkCount = 2500;
              loadDataset(2500);
            }}
          >
            2,500 Rows
          </button>
          <button type="button" class="showcase-btn" onclick={runBatchEdit}>
            Batch Update 50 Rows
          </button>
        {/if}

        <button
          type="button"
          class="showcase-btn"
          disabled={!history.state.current.canUndo}
          onclick={() => void grid.undo()}
        >
          Undo ({history.state.current.undoDepth})
        </button>
        <button
          type="button"
          class="showcase-btn"
          disabled={!history.state.current.canRedo}
          onclick={() => void grid.redo()}
        >
          Redo ({history.state.current.redoDepth})
        </button>
        <button
          type="button"
          class="showcase-btn"
          onclick={() =>
            downloadText("zealagrid-svelte-orders.csv", exportDataGridCsv(grid, { bom: true }))
          }
        >
          Export CSV
        </button>
        <button
          type="button"
          class="showcase-btn"
          onclick={() =>
            loadDataset(
              mode === "prebuilt" ? prebuiltCount : mode === "benchmark" ? benchmarkCount : 30,
            )
          }
        >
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
          Editing:
          <code>
            {gridState.current.editing
              ? `${gridState.current.editing.cell.columnId} (${gridState.current.editing.status})`
              : "idle"}
          </code>
        </span>
        <span>
          Last Zod:
          <code>{lastTimingMs !== null ? `${lastTimingMs.toFixed(2)} ms` : "—"}</code>
        </span>
        {#if mode === "benchmark"}
          <span>Rejected: <code>{rejectedCount}</code></span>
        {/if}
      </div>

      <div class="showcase-error-slot" aria-live="polite">
        {#if validationMessage}
          <div class="showcase-error-banner">Zod error: {validationMessage}</div>
        {/if}
      </div>
    </div>

    {#if mode === "headless"}
      <div class="base-grid-viewport" style="max-height: 420px">
        <Grid
          instance={grid}
          rowCount={rowIds.current.length + 1}
          columnCount={columnIds.current.length}
          aria-label="Headless Svelte Orders"
        >
          <GridHeader>
            <GridHeaderRow rowIndex={1}>
              {#each columnIds.current as colId, idx (colId)}
                <GridColumnHeader colIndex={idx + 1} class="base-grid-column-header">
                  <span>{COLUMN_TITLES[String(colId)] ?? String(colId)}</span>
                  <GridColumnResizeHandle columnId={colId} />
                </GridColumnHeader>
              {/each}
            </GridHeaderRow>
          </GridHeader>
          <GridBody>
            {#each rowIds.current as rowId, rIdx (rowId)}
              {@const row = rows[rIdx]}
              <GridRow rowIndex={rIdx + 2}>
                {#each columnIds.current as colId (`${String(rowId)}:${String(colId)}`)}
                  <GridCell {rowId} columnId={colId}>
                    {#snippet children({ state, cell })}
                      {#if state.editing}
                        <DataGridEditor {cell} />
                      {:else if colId === "status" && row}
                        <span class="status-badge status-badge--{row.status}">{row.status}</span>
                      {:else if row}
                        {@const col = columns.find((c) => c.id === colId)}
                        {String(col ? col.getValue(row) : "")}
                      {/if}
                    {/snippet}
                  </GridCell>
                {/each}
              </GridRow>
            {/each}
          </GridBody>
        </Grid>
      </div>
    {:else}
      <div class="showcase-grid-scroll">
        <DataGrid
          instance={grid}
          columns={columns as never}
          virtualize={true}
          maxHeight={480}
          messages={locale === "vi" ? dataGridMessagesVi : dataGridMessagesEn}
          ariaLabel="Orders spreadsheet"
        >
          {#snippet cell({ column, value })}
            {#if column.id === "status"}
              <span class="status-badge status-badge--{String(value)}">{String(value)}</span>
            {:else}
              {String(value ?? "")}
            {/if}
          {/snippet}
        </DataGrid>
      </div>
    {/if}
  </section>

  <footer class="showcase-card">
    <ul class="showcase-hints">
      <li>
        <strong>Navigate:</strong> Arrow keys, <code>Home</code>/<code>End</code>,
        <code>PageUp</code>/<code>PageDown</code>, <code>Shift+Arrow</code> for ranges.
      </li>
      <li>
        <strong>Edit &amp; IME:</strong> Press <code>Enter</code>, <code>F2</code>, or type directly
        (IME/Vietnamese Telex safe); <code>Escape</code> cancels.
      </li>
      <li>
        <strong>Clipboard &amp; History:</strong> <code>Ctrl/Cmd+C</code>, <code>Ctrl/Cmd+X</code>,
        <code>Ctrl/Cmd+V</code>, <code>Ctrl/Cmd+Z</code> / <code>Ctrl/Cmd+Y</code>.
      </li>
    </ul>
  </footer>
</main>
