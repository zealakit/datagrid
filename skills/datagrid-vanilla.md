---
name: datagrid-vanilla
description: Complete guide and contract for building data grids with @zealakit/datagrid-vanilla (v1.0.0-beta.3) — framework-free DOM attachment, editing sessionId contract, announcements, and AI guardrails.
---

# `@zealakit/datagrid-vanilla`

Framework-free DOM adapter for Zealakit Data Grid (Zealagrid). Zero UI framework required — works in plain TypeScript/JavaScript, Web Components, or custom DOM renderers from **one root entry point** (`@zealakit/datagrid-vanilla`).

## 1. Installation

```bash
npm install @zealakit/datagrid @zealakit/datagrid-vanilla @zealakit/ui-engine
```

- **Peer dependencies:** `@zealakit/datagrid` (`^1.0.0-beta.3`), `@zealakit/ui-engine` (`^1.0.0-beta.2`).
- **Never install `@zealakit/datagrid-dom`** — it is private and bundled automatically into the adapter.
- **No subpath imports** — always import from `"@zealakit/datagrid-vanilla"`.

---

## 2. Quick Start (Beginner-Friendly)

```ts
import {
  announceDataGrid,
  attachDataGridCell,
  attachDataGridContainer,
  attachDataGridEditor,
  createDataGrid,
} from "@zealakit/datagrid-vanilla";

type Order = { id: string; customer: string; amount: number };

let rows: Order[] = [
  { id: "ORD-1", customer: "Ada Lovelace", amount: 420 },
  { id: "ORD-2", customer: "Grace Hopper", amount: 890 },
];

const columns = [
  { id: "customer", getValue: (r: Order) => r.customer },
  { id: "amount", getValue: (r: Order) => r.amount },
];

const grid = createDataGrid<Order, string, string>({
  rows,
  columns,
  getRowId: (r) => r.id,
  commitEdit: (change) => {
    rows = rows.map((r) =>
      r.id === change.cell.rowId ? { ...r, [change.cell.columnId]: change.value } : r,
    );
    grid.updateView({ rows });
  },
  commitCellChanges: (changes) => {
    const updates = new Map<string, Record<string, unknown>>();
    for (const c of changes) {
      const bucket = updates.get(c.cell.rowId) ?? {};
      bucket[c.cell.columnId] = c.value;
      updates.set(c.cell.rowId, bucket);
    }
    rows = rows.map((r) => (updates.has(r.id) ? { ...r, ...updates.get(r.id) } : r));
    grid.updateView({ rows });
  },
  history: {},
});

const container = document.getElementById("grid-root")!;
const detachContainer = attachDataGridContainer(container, { grid });
const stopAnnouncements = announceDataGrid(grid);

let cellCleanups: Array<() => void> = [];

function render() {
  for (const cleanup of cellCleanups) cleanup();
  cellCleanups = [];
  container.replaceChildren();

  const editing = grid.getState().editing;
  const table = document.createElement("table");
  table.setAttribute("role", "grid");

  const tbody = document.createElement("tbody");
  for (const row of rows) {
    const tr = document.createElement("tr");
    tr.setAttribute("role", "row");

    for (const col of columns) {
      const td = document.createElement("td");
      td.setAttribute("role", "gridcell");
      const cell = { rowId: row.id, columnId: col.id };
      cellCleanups.push(attachDataGridCell(td, { grid, cell }));

      const isEditing =
        editing !== null &&
        editing.cell.rowId === row.id &&
        editing.cell.columnId === col.id;

      if (isEditing) {
        const input = document.createElement("input");
        input.value = String(editing.draftValue ?? "");
        const sessionId = editing.id;
        input.addEventListener("input", () => {
          grid.updateDraft(sessionId, input.value);
        });
        input.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            void grid.commitEdit(sessionId);
          } else if (e.key === "Escape") {
            e.preventDefault();
            void grid.cancelEdit(sessionId);
          }
        });
        td.appendChild(input);
        // Exact 3-argument signature: (grid, cell, editorElement)
        cellCleanups.push(attachDataGridEditor(grid, cell, input));
      } else {
        td.textContent = String(col.getValue(row) ?? "");
      }

      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  container.appendChild(table);
}

const unsubscribe = grid.subscribe(render);
render();

// On teardown:
// unsubscribe();
// for (const cleanup of cellCleanups) cleanup();
// detachContainer();
// stopAnnouncements();
// grid.dispose();
```

---

## 3. Exact Imperative API Signatures (For AI & Professionals)

- `createDataGrid(options)` → `DataGridInstance`
- `attachDataGridContainer(element, { grid, rowCount?, columnCount?, keyboardOptions? })` → `() => void` (binds keyboard, clipboard, and container focus fallback)
- `attachDataGridCell(element, { grid, cell, onChange? })` → `() => void` (registers focus target by stable `{ rowId, columnId }`, binds pointer selection & double-click edit)
- `attachDataGridEditor(grid, cell, editorElement)` → `() => void` (**3 arguments!** Registers the editor focus target and editor key-claim handling)
- `announceDataGrid(grid)` → `() => void` (wires `@zealakit/ui-engine` accessible announcements)
- **Editing session methods (all require `sessionId` from `editing.id`):**
  - `grid.beginEdit(cell, options?)`
  - `grid.updateDraft(sessionId, draftValue)`
  - `grid.commitEdit(sessionId)` → `Promise<CommitEditResult>`
  - `grid.cancelEdit(sessionId)`
- **Subscriptions:**
  - `grid.subscribe(listener)` → `() => void`
  - `attachDataGridCell(element, { grid, cell, onChange })` for granular per-cell updates without re-rendering the whole table
- **Utilities:** `exportDataGridCsv`, `getDataGridExportMatrix`, `getDataGridLayoutState`, `setDataGridLayoutState`, `downloadText`

---

## 4. Common Pitfalls & AI Guardrails

1. **`attachDataGridEditor` takes 3 arguments:**
   - Always call `attachDataGridEditor(grid, cell, inputElement)` — omitting `cell` fails typechecking and breaks focus registration.
2. **Always pass `sessionId` (`editing.id`) to `updateDraft`, `commitEdit`, and `cancelEdit`:**
   - Read `const sessionId = editing.id` from `grid.getState().editing`. Calling `grid.commitEdit()` without `sessionId` throws/fails (`DG0004`).
3. **Never use `innerHTML`, `outerHTML`, `insertAdjacentHTML`, or `style.cssText`:**
   - Always build DOM nodes with `document.createElement`, `textContent`, `replaceChildren()`, and `element.style.setProperty(...)`. This is enforced by the repo's HTML-sink check.
4. **Always clean up old cell/editor attachments before re-rendering:**
   - Keep an array of cleanup functions returned by `attachDataGridCell` / `attachDataGridEditor` and invoke them before rebuilding DOM nodes so no stale listeners or focus targets leak.
5. **Large datasets (1,000+ rows):**
   - Use windowed row slicing (render only visible rows + overscan) instead of appending thousands of `<tr>` nodes to the DOM at once.
6. **Never combine `grouping` + `tree` (`DG0011`) or mutate selection while editing (`DG0005`).**
7. **Always dispose:**
   - Call `unsubscribe()`, `detachContainer()`, `stopAnnouncements()`, and `grid.dispose()` on teardown.

---

## 5. Reference Example

- Full 3-tab showcase (Prebuilt-style Orders, Base Custom + Zod Validation, 1,000+ row Windowed Benchmark): `examples/vanilla` (`pnpm dev:vanilla`)
