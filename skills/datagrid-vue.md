---
name: datagrid-vue
description: Complete guide and contract for building data grids with @zealakit/datagrid-vue (v1.0.0-beta.1) — beginner-friendly Quick Start, VeeValidate editing, composables, ARIA layout CSS, and AI guardrails.
---

# `@zealakit/datagrid-vue`

Zealakit Data Grid (Zealagrid) for Vue 3 (`^3.5.0`). Headless-first, spreadsheet-capable data grid with Prebuilt `<DataGrid>`, Base `<Grid*>` components, and Composition API composables from **one root entry point** (`@zealakit/datagrid-vue`).

## 1. Installation

```bash
npm install @zealakit/datagrid @zealakit/datagrid-vue @zealakit/ui-engine
# Optional (recommended for form/cell validation in Vue):
npm install vee-validate
```

- **Peer dependencies:** `vue` (`^3.5.0`), `@zealakit/datagrid` (`^1.0.0-beta.1`), `@zealakit/ui-engine` (`^1.0.0-beta.1`).
- **Never install `@zealakit/datagrid-dom`** — it is private and bundled automatically into the adapter.
- **No subpath imports** — always import from `"@zealakit/datagrid-vue"`.

---

## 2. Quick Start (Beginner-Friendly)

### Managed Mode (Simplest)

In managed mode, `<DataGrid>` creates and disposes the grid instance for you and attaches a default text editor automatically for editable columns.

```vue
<script setup lang="ts">
import { ref } from "vue";
import { DataGrid } from "@zealakit/datagrid-vue";
import type { DataGridColumn } from "@zealakit/datagrid-vue";

type Order = { id: string; customer: string; amount: number };

const rows = ref<Order[]>([
  { id: "ORD-1", customer: "Ada Lovelace", amount: 420 },
  { id: "ORD-2", customer: "Grace Hopper", amount: 890 },
]);

const columns: DataGridColumn<Order>[] = [
  { id: "customer", header: "Customer", accessorKey: "customer", editable: true },
  { id: "amount", header: "Amount", accessorKey: "amount", editable: true },
];

function handleCellChange(change: { cell: { rowId: string; columnId: string }; value: unknown }) {
  rows.value = rows.value.map((r) =>
    r.id === change.cell.rowId ? { ...r, [change.cell.columnId]: change.value } : r,
  );
}
</script>

<template>
  <DataGrid
    :rows="rows"
    :columns="columns"
    :get-row-id="(r: Order) => r.id"
    :on-cell-change="handleCellChange"
    aria-label="Orders"
  />
</template>
```

### Required CSS for ARIA Grid Layout

`@zealakit/datagrid-vue` renders semantic ARIA `<div>` roles (`[role="grid"]`, `[role="rowgroup"]`, `[role="row"]`, `[role="columnheader"]`, `[role="gridcell"]`) rather than `<table>`. Apply CSS table layout so columns align cleanly:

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

## 3. External Instance + VeeValidate Pattern (Recommended for Complex Grids)

When you create the grid yourself with `createDataGrid(...)` (for toolbar undo/redo, sorting, filtering, search, or custom Base `<Grid*>` layouts), **keep two critical rules in mind**:

1. **Every editable column MUST provide `component` when passing an external `instance` to `<DataGrid :instance="grid" />`.** `<DataGrid>` only auto-attaches its built-in `DefaultTextEditor` in managed mode.
2. **Dispose on unmount** via `onBeforeUnmount(() => grid.dispose())` (and clean up `announceDataGrid` if used).

```ts
// Custom VeeValidate cell editor (see examples/vue/src/components/VueVeeCellEditor.vue)
// Uses `useField(() => props.columnId, fieldRules)` from `vee-validate` to validate live
// and calls `props.commit()` on Enter / `props.cancel()` on Escape.
```

```ts
import { onBeforeUnmount, shallowRef, watch } from "vue";
import { createDataGrid, useDataGridHistory } from "@zealakit/datagrid-vue";

const rows = shallowRef<Order[]>(initialRows);

const grid = createDataGrid<Order, string, unknown>({
  rows: rows.value,
  columns: [
    {
      id: "customer",
      header: "Customer",
      accessorKey: "customer",
      editable: true,
      component: VueVeeCellEditor, // REQUIRED for external instance editing
    },
  ],
  getRowId: (r) => r.id,
  onCellChange: (change) => {
    rows.value = rows.value.map((r) =>
      r.id === change.cell.rowId ? { ...r, [change.cell.columnId]: change.value } : r,
    );
  },
  onCellsChange: (batch) => {
    // Required for clipboard cut/paste, history undo/redo, and fill handle
  },
  validateEdit: ({ row, cell, value }) => {
    // Note: parameter key is `value` (NOT `draftValue`)
    if (cell.columnId === "customer" && String(value ?? "").trim().length < 2) {
      return "Customer name must be at least 2 characters";
    }
    return undefined;
  },
  history: true,
});

watch(rows, (next) => grid.updateView({ rows: next }));

const history = useDataGridHistory(grid);
// Read reactive state via `history.state.value.canUndo` / `history.state.value.canRedo`

onBeforeUnmount(() => grid.dispose());
```

---

## 4. Public API Summary

- **Prebuilt:** `DataGrid`
- **Base Components:** `Grid`, `GridHeader`, `GridHeaderRow`, `GridColumnHeader`, `GridBody`, `GridRow`, `GridCell`, `DataGridEditor`
- **Composables:**
  - `createDataGrid(options)` — creates a framework-owned grid instance
  - `useDataGridState(grid)` — reactive `ShallowRef` of grid state
  - `useDataGridCell(grid, cell)` — granular cell subscription + ARIA props + focus ref
  - `useDataGridSelection(grid)` — active cell / selection state
  - `useDataGridEditing(grid)` — active editing session
  - `useDataGridRange(grid)` — range selection state
  - `useDataGridHistory(grid)` — returns `{ state: Ref<HistoryState>, undo, redo, clearHistory }`
  - `useDataGridAnnouncements(grid)` — wires `@zealakit/ui-engine` live-region announcements
- **Utilities:** `serializeDataGridCsv`, `getDataGridExportMatrix`, `serializeDataGridLayout`, `deserializeDataGridLayout`

---

## 5. Common Pitfalls & AI Guardrails

1. **External `instance` cells won't open an editor:**
   - Cause: editable columns omitted `component`.
   - Fix: pass a Vue component on `column.component` (accepts `value`, `onChange`, `commit`, `cancel`, `error`, `a11y`, `registerFocusTarget`).
2. **Wrong `useDataGridHistory` access:**
   - `useDataGridHistory(grid)` returns `{ state, undo, redo, clearHistory }`. Access `history.state.value.canUndo` (not `history.value.canUndo`).
3. **Wrong `validateEdit` argument key:**
   - `validateEdit` receives `{ row, cell, value, signal }` — use `value`, not `draftValue`.
4. **Never mutate `rows.value` in place:**
   - Replace the array (`rows.value = rows.value.map(...)`) and call `grid.updateView({ rows: next })`.
5. **Never use `v-html` with cell data:**
   - Always render cell values as text interpolation (`{{ value }}`).
6. **Never combine `grouping` + `tree` (`DG0011`) or mutate selection while editing (`DG0005`).**
7. **Always pass `onCellsChange` when enabling `history`, `clipboard`, or `fillHandle`.**

---

## 6. Reference Example

- Full 3-tab showcase (Prebuilt `<DataGrid>`, Base `<Grid*>` + Composables, 1,000+ row Benchmark & VeeValidate): `examples/vue` (`pnpm dev:vue`)
