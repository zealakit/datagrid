---
name: datagrid-react
description: Complete guide and contract for building data grids with @zealakit/datagrid-react (v1.0.0) — beginner-friendly Quick Start plus exact API signatures, invariants, pitfalls, and AI guardrails.
---

# `@zealakit/datagrid-react`

Zealakit Data Grid (Zealagrid) for React 18 & 19. Headless-first, spreadsheet-capable data grid with three progressive API levels exported from **one root entry point** (`@zealakit/datagrid-react`).

## 1. Installation

```bash
npm install @zealakit/datagrid @zealakit/datagrid-react @zealakit/ui-engine
# or: pnpm add @zealakit/datagrid @zealakit/datagrid-react @zealakit/ui-engine
```

- **Peer dependencies:** `react` (`^18.0.0 || ^19.0.0`), `react-dom` (`^18.0.0 || ^19.0.0`), `@zealakit/datagrid` (`^1.0.0`), `@zealakit/ui-engine` (`^1.0.0`).
- **Never install `@zealakit/datagrid-dom`** — it is private and bundled automatically into the adapter.
- **No subpath imports** — always import from `"@zealakit/datagrid-react"`.
- **`@zealakit/ui-engine` role:** Strictly provides accessible live-region announcements (`announce`) and overlay/Escape stacking (`createLayer`). It imposes zero styling or theme assumptions.

---

## 2. Quick Start (Beginner-Friendly)

Start with `<DataGrid>` (Prebuilt level). Define `columns` outside your component (or wrap in `useMemo`) so column references stay stable across renders.

```tsx
import { useCallback, useMemo, useState } from "react";
import { DataGrid } from "@zealakit/datagrid-react";
import type {
  DataGridCellChange,
  DataGridCellsChange,
  DataGridColumns,
} from "@zealakit/datagrid-react";

type Order = { id: string; customer: string; amount: number; express: boolean };

const INITIAL_ROWS: Order[] = [
  { id: "ORD-1", customer: "Ada Lovelace", amount: 420, express: true },
  { id: "ORD-2", customer: "Grace Hopper", amount: 890, express: false },
];

const COLUMNS = [
  { id: "customer", header: "Customer", accessorKey: "customer", type: "text", editable: true, width: 200 },
  { id: "amount", header: "Amount", accessorKey: "amount", type: "number", editable: true, width: 120 },
  { id: "express", header: "Express", accessorKey: "express", type: "boolean", editable: true, width: 100 },
] satisfies DataGridColumns<Order>;

export function OrdersGrid() {
  const [rows, setRows] = useState(INITIAL_ROWS);

  const getRowId = useCallback((row: Order) => row.id, []);

  const handleCellChange = useCallback((change: DataGridCellChange<Order, string, unknown>) => {
    setRows((prev) =>
      prev.map((row) =>
        row.id === change.cell.rowId
          ? { ...row, [change.cell.columnId]: change.value }
          : row,
      ),
    );
  }, []);

  const handleCellsChange = useCallback((batch: DataGridCellsChange<Order, string, unknown>) => {
    const updates = new Map<string, Record<string, unknown>>();
    for (const c of batch.changes) {
      const bucket = updates.get(c.cell.rowId) ?? {};
      bucket[c.cell.columnId] = c.value;
      updates.set(c.cell.rowId, bucket);
    }
    setRows((prev) =>
      prev.map((row) => (updates.has(row.id) ? { ...row, ...updates.get(row.id) } : row)),
    );
  }, []);

  const features = useMemo(
    () => ({
      editing: true,
      sorting: true,
      filtering: true,
      selection: "range",
      clipboard: true,
      history: true,
      fillHandle: true,
      columnResizing: true,
      rowResizing: true,
    }),
    [],
  );

  return (
    <DataGrid
      rows={rows}
      columns={COLUMNS}
      getRowId={getRowId}
      onCellChange={handleCellChange}
      onCellsChange={handleCellsChange}
      features={features}
      aria-label="Orders"
    />
  );
}
```

### Required CSS for Column & Row Resizing

When using `columnResizing` or explicit `width` values on a `<table>` grid, enforce fixed table layout so `<colgroup><col style={{ width }} /></colgroup>` strictly controls column widths:

```css
.my-grid table {
  table-layout: fixed;
  width: 0;
  min-width: 100%;
  border-collapse: collapse;
}
```

---

## 3. Three Progressive API Levels

| Level | Exports | When to use |
| --- | --- | --- |
| **1. Prebuilt** | `<DataGrid />` | Fast setup with built-in editing, sorting, filtering, search, grouping, tree, pagination, virtualization, resizing, clipboard, history, and fill handle. |
| **2. Base Components** | `<Grid>`, `<GridHeader>`, `<GridHeaderRow>`, `<GridColumnHeader>`, `<GridSelectableColumnHeader>`, `<GridCornerHeader>`, `<GridBody>`, `<GridRow>`, `<GridRowHeader>`, `<GridCell>`, `<GridColumnResizeHandle>`, `<GridRowResizeHandle>`, `<DataGridEditor>`, `<Pagination.*>` | Full markup/styling control (Tailwind, shadcn/ui, CSS Modules) over a `createDataGrid(...)` instance. |
| **3. Hooks & Functions** | `createDataGrid`, `useDataGridState`, `useDataGridCell`, `useDataGridCellError`, `useDataGridSelection`, `useDataGridEditing`, `useDataGridEditorFocusTarget`, `useDataGridRange`, `useDataGridRangeSelection`, `useDataGridClipboard`, `useDataGridHistory`, `useDataGridFillPreview`, `useDataGridVirtualizer`, `useDataGridColumnSize`, `useDataGridRowSize`, `useDataGridAnnouncements`, `useDataGridFrozenLayout`, `useDataGridExport`, `useDataGridLayoutState`, `usePagination`, `toPaginationController`, `getPaginationRange`, `computePaginationSnapshot` | Custom renderers, toolbars, external editors, or headless integration. |

All three levels share the **same grid instance and Core engine**.

---

## 4. Built-in Modules & Features

Pass module configs into `createDataGrid({ modules: { ... } })` or enable via `<DataGrid features={{ ... }} />`:

- **Data pipeline:** `sorting`, `filtering`, `search`, `grouping`, `tree`, `pagination`, `columnLayout` (pinning, visibility, reordering), `rows` (selection, pinning, DnD reorder).
- **Server-side data:** `dataSource` block cache (do not call `updateView({ columns })` while `dataSource` is active).
- **Virtualization:** `useDataGridVirtualizer` (Fenwick tree variable-height rows + column windowing). In Prebuilt `<DataGrid>`, auto-virtualization activates when `rows.length > 1000` (`AUTO_VIRTUALIZATION_ROW_THRESHOLD = 1000`); pass `features.virtualization: { height: 480, overscan: 5 }` to enable at `<= 1000` rows.
- **Spreadsheet interactions:** `rangeSelection`, `clipboard` (TSV + HTML `<table>` + `formulaGuard: "prefix-quote" | "strip" | "off"`), `history` (operation-based undo/redo), `fillHandle`.
- **Export & persistence:** `exportDataGridCsv`, `getDataGridExportMatrix`, `useDataGridExport`, `getDataGridLayoutState`, `setDataGridLayoutState`, `useDataGridLayoutState`.
- **Headless pagination:** `usePagination` (controlled/uncontrolled, client slicing, server/async total), `toPaginationController` (adapts `useDataGridPagination` results), unstyled compound `Pagination` primitives (`Pagination.Root`, `First`, `Prev`, `Next`, `Last`, `List`, `Item`, `Ellipsis`, `PageSize`, `Summary`), and `features.pagination.renderPager` in both managed and external `<DataGrid>`.
- **TanStack Table interop:** `fromTanStackTable`.

---

## 5. Exact Hook & Editor Contracts (For AI & Professionals)

### Granular Subscriptions (Performance Critical)
- Subscribe **cells** with `useDataGridCell(grid, cell)` — never subscribe every cell to `useDataGridState(grid)`.
- `useDataGridCellError(grid, cell)` returns `unknown` (`undefined` when there is no error — **not** `null`). Always guard with `error !== undefined && error !== null` and reserve a fixed `min-height` error slot so validation messages do not cause layout shift or focus flicker.

### Custom Editor Contract
```tsx
function CustomEditor({
  value,
  onChange,
  commit,
  cancel,
  a11y,
  registerFocusTarget,
}: DataGridEditorRenderProps<Order, string, unknown>) {
  const inputRef = useRef<HTMLInputElement>(null);
  // Exact 2-arg signature, returns void:
  useDataGridEditorFocusTarget(inputRef, registerFocusTarget);

  return (
    <input
      ref={inputRef}
      value={String(value ?? "")}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          void commit();
        } else if (e.key === "Escape") {
          e.preventDefault();
          cancel();
        }
      }}
      {...a11y.editorProps}
    />
  );
}
```

- `a11y.editorProps` supplies `aria-invalid`, `aria-busy`, and `aria-describedby`.
- Never commit on `blur` or `unmount` — commits and cancels must be explicit.
- Validators and commit handlers receive an `AbortSignal` (`context.signal`) that aborts if the draft is superseded, cancelled, or disposed.

### Base `<Grid>` External Instance Wiring
- Pass `instance={grid}` (not the deprecated `grid` prop).
- Wire `useDataGridColumnSize(grid, col.id)` and `useDataGridRowSize(grid, rowId)` when using `<GridColumnResizeHandle>` / `<GridRowResizeHandle>` in Base mode.

---

## 6. Common Pitfalls & AI Guardrails

1. **Inline `columns` / `features` / callbacks on `<DataGrid>`:**
   - Passing a fresh `columns` array every render triggers a `columns-identity-churn` dev warning after 3 renders.
   - Changing the module/history/batch-writer signature recreates the underlying grid instance. Always hoist constants or memoize with `useMemo` / `useCallback`.
2. **Missing `onCellsChange`:**
   - Enabling `clipboard` (cut/paste), `history` (undo/redo), or `fillHandle` requires `onCellsChange` so multi-cell batches can be applied to your state.
3. **Never mix `instance` with managed props on `<DataGrid>`:**
   - Either let `<DataGrid>` own the instance (`rows`, `columns`, `getRowId`, `features`) OR pass a pre-created `instance={grid}` and manage disposal yourself.
4. **Never combine `grouping` + `tree`:**
   - Mutually exclusive; throws `DG0011`.
5. **Never mutate selection while editing:**
   - Throws `DG0005`. Always `commitEdit` or `cancelEdit` first.
6. **Never use array indices as cell identity:**
   - Every cell is `{ rowId, columnId }`. `getRowId` must return a stable `string | number`.
7. **Security (No HTML Sinks):**
   - Never use `dangerouslySetInnerHTML`, `innerHTML`, or `style.cssText` with cell data. Keep `formulaGuard: "prefix-quote"` enabled for spreadsheet-safe copy/paste.

### Core Error Codes (`DG0001`–`DG0012`)

| Code | Meaning |
| --- | --- |
| `DG0001` | Duplicate row ID |
| `DG0002` | Duplicate column ID |
| `DG0003` | Store disposed |
| `DG0004` | Command issued during a notification pass |
| `DG0005` | Selection change while an edit session is active |
| `DG0006` | Cell address does not exist |
| `DG0007` | Unknown row/column/header ID |
| `DG0008` | Invalid size or size constraint |
| `DG0009` | Invalid header configuration |
| `DG0010` | Duplicate module name |
| `DG0011` | Two view stages of the same kind (e.g. `grouping` + `tree`) |
| `DG0012` | Invalid row patch order |

---

## 7. Reference Examples

- Full 3-tab showcase (Prebuilt, Base + React Hook Form + Zod, 1,000+ row Benchmark): `examples/react` (`pnpm dev:react`)
- Next.js App Router SSR/client example: `examples/nextjs` (`pnpm dev:nextjs`)
