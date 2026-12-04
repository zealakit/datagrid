---
name: datagrid-svelte
description: Complete guide and contract for building data grids with @zealakit/datagrid-svelte (v1.0.0-beta.2) — Svelte 5 runes readers, Quick Start, ARIA layout CSS, and AI guardrails.
---

# `@zealakit/datagrid-svelte`

Zealakit Data Grid (Zealagrid) for **Svelte 5** (`^5.0.0`). Headless-first, spreadsheet-capable data grid with Prebuilt `<DataGrid>`, Base `<Grid*>` components, and Svelte 5 rune-backed readers from **one root entry point** (`@zealakit/datagrid-svelte`).

## 1. Installation

```bash
npm install @zealakit/datagrid @zealakit/datagrid-svelte @zealakit/ui-engine
```

- **Peer dependencies:** `svelte` (`^5.20.0`), `@zealakit/datagrid` (`^1.0.0-beta.1`), `@zealakit/ui-engine` (`^1.0.0-beta.1`).
- **Never install `@zealakit/datagrid-dom`** — it is private and bundled automatically into the adapter.
- **No subpath imports** — always import from `"@zealakit/datagrid-svelte"`.

---

## 2. Quick Start (Beginner-Friendly)

```svelte
<script lang="ts">
  import { DataGrid } from "@zealakit/datagrid-svelte";
  import type { SvelteDataGridColumn } from "@zealakit/datagrid-svelte";

  type Order = { id: string; customer: string; amount: number };

  let rows = $state<Order[]>([
    { id: "ORD-1", customer: "Ada Lovelace", amount: 420 },
    { id: "ORD-2", customer: "Grace Hopper", amount: 890 },
  ]);

  const columns: SvelteDataGridColumn<Order>[] = [
    { id: "customer", header: "Customer", getValue: (r) => r.customer, editable: true },
    { id: "amount", header: "Amount", getValue: (r) => r.amount, editable: true },
  ];

  function handleCellChange(change: { cell: { rowId: string; columnId: string }; value: unknown }) {
    rows = rows.map((r) =>
      r.id === change.cell.rowId ? { ...r, [change.cell.columnId]: change.value } : r,
    );
  }
</script>

<DataGrid
  {rows}
  {columns}
  getRowId={(r) => r.id}
  onCellChange={handleCellChange}
  aria-label="Orders"
/>
```

### Required CSS for ARIA Grid Layout

`@zealakit/datagrid-svelte` renders semantic ARIA `<div>` roles (`[role="grid"]`, `[role="rowgroup"]`, `[role="row"]`, `[role="columnheader"]`, `[role="gridcell"]`). Style them with CSS table layout so columns stay aligned:

```css
[role="grid"] {
  display: table;
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
}
[role="grid"] > [role="rowgroup"]:first-child {
  display: table-header-group;
}
[role="grid"] > [role="rowgroup"]:last-child {
  display: table-row-group;
}
[role="row"] {
  display: table-row;
}
[role="columnheader"],
[role="gridcell"],
[role="rowheader"] {
  display: table-cell;
  vertical-align: middle;
}
```

---

## 3. External Instance + Svelte 5 Rune Readers

```svelte
<script lang="ts">
  import { onDestroy } from "svelte";
  import {
    createDataGrid,
    dataGridState,
    dataGridHistory,
    DataGrid,
  } from "@zealakit/datagrid-svelte";

  type Order = { id: string; customer: string; amount: number };

  // Keep a plain initial array so `createDataGrid` does not capture reactive `$state` locally
  const initialRows: Order[] = [
    { id: "ORD-1", customer: "Ada Lovelace", amount: 420 },
    { id: "ORD-2", customer: "Grace Hopper", amount: 890 },
  ];

  let rows = $state<Order[]>(initialRows);

  const grid = createDataGrid<Order, string, string>({
    rows: initialRows,
    columns: [
      { id: "customer", getValue: (r) => r.customer },
      { id: "amount", getValue: (r) => r.amount },
    ],
    getRowId: (r) => r.id,
    commitEdit: (change) => {
      rows = rows.map((r) =>
        r.id === change.cell.rowId ? { ...r, [change.cell.columnId]: change.value } : r,
      );
    },
    commitCellChanges: (changes) => {
      const updates = new Map<string, Record<string, unknown>>();
      for (const c of changes) {
        const bucket = updates.get(c.cell.rowId) ?? {};
        bucket[c.cell.columnId] = c.value;
        updates.set(c.cell.rowId, bucket);
      }
      rows = rows.map((r) => (updates.has(r.id) ? { ...r, ...updates.get(r.id) } : r));
    },
    history: {},
  });

  $effect(() => {
    grid.updateView({ rows });
  });

  const gridState = dataGridState(grid);
  const history = dataGridHistory(grid);

  onDestroy(() => grid.dispose());
</script>

<button onclick={() => history.undo()} disabled={!history.state.current.canUndo}>Undo</button>
<button onclick={() => history.redo()} disabled={!history.state.current.canRedo}>Redo</button>

<DataGrid instance={grid} aria-label="Orders" />
```

---

## 4. Public API Summary

- **Prebuilt:** `DataGrid`
- **Base Components:** `Grid`, `GridHeader`, `GridHeaderRow`, `GridColumnHeader`, `GridBody`, `GridRow`, `GridCell`, `DataGridEditor`
- **Svelte 5 Readers (Reactive `.current`):**
  - `createDataGrid(options)` — creates the grid instance
  - `dataGridState(grid)` — `{ current: GridState }`
  - `dataGridCell(grid, cell)` — granular cell reader `{ state: CellSnapshot, attrs: DataGridCellAttrs }` (read `cellState.state.active`, not `cellState.current.isActive`)
  - `dataGridSelection(grid)` — `{ current: SelectionSnapshot }`
  - `dataGridEditing(grid)` — `{ current: EditingSession | null }`
  - `dataGridRange(grid)` — `{ current: RangeSelection | null }`
  - `dataGridHistory(grid)` — `{ state: { current: HistoryState }, undo, redo, clearHistory }`
- **Utilities:** `exportDataGridCsv`, `getDataGridExportMatrix`, `getDataGridLayoutState`, `setDataGridLayoutState`, `downloadText`

---

## 5. Common Pitfalls & AI Guardrails

1. **`dataGridHistory(grid)` shape — CRITICAL:**
   - `dataGridHistory(grid)` returns `{ state, undo, redo, clearHistory }`.
   - Read **`history.state.current.canUndo`** and **`history.state.current.canRedo`** — reading `history.current.canUndo` throws a `TypeError` at mount and results in a blank page!
2. **Svelte 5 `state_referenced_locally` warning:**
   - Pass a plain initial array (`initialRows`) to `createDataGrid({ rows: initialRows })`, then synchronize reactive `$state` changes via `$effect(() => { grid.updateView({ rows }); })`.
3. **Never use `{@html ...}` with cell data:**
   - Render cell values as plain text expressions (`{value}`).
4. **Dispose external instances:**
   - Always call `onDestroy(() => grid.dispose())` when creating an instance with `createDataGrid`.
5. **Never combine `grouping` + `tree` (`DG0011`) or mutate selection while editing (`DG0005`).**
6. **Always pass `commitCellChanges` when enabling `history`, `clipboard`, or `fillHandle`.**

---

## 6. Reference Example

- Full 3-tab showcase (Prebuilt `<DataGrid>`, Base `<Grid*>` + Runes, 1,000+ row Benchmark): `examples/svelte` (`pnpm dev:svelte`)
