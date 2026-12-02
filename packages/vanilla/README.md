# `@zealakit/datagrid-vanilla`

> **English** · [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/packages/vanilla/README_VI.md) · [中文](https://github.com/zealakit/datagrid/blob/main/packages/vanilla/README_CN.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Framework-free DOM adapter for Zealakit Data Grid (Zealagrid): imperative grid creation, DOM container/cell/editor attachment, accessible announcements, clipboard, history, and export utilities with zero UI framework dependencies.

## Installation

```bash
npm install @zealakit/datagrid-vanilla @zealakit/ui-engine
```

- **Peer dependencies:** `@zealakit/ui-engine` (`^1.0.0-beta.1`).
- Do not install `@zealakit/datagrid-core` or `@zealakit/datagrid-dom` — both are vendored automatically.
- Import everything from `"@zealakit/datagrid-vanilla"` (no subpath imports).

## Quick Start

```ts
import {
  announceDataGrid,
  attachDataGridCell,
  attachDataGridContainer,
  attachDataGridEditor,
  createDataGrid,
} from "@zealakit/datagrid-vanilla";

type Row = { id: string; name: string; amount: number };

let rows: Row[] = [
  { id: "1", name: "Ada Lovelace", amount: 420 },
  { id: "2", name: "Grace Hopper", amount: 890 },
];

const columns = [
  { id: "name", header: "Name", accessorKey: "name" as const, editable: true },
  { id: "amount", header: "Amount", accessorKey: "amount" as const, editable: true },
];

const grid = createDataGrid<Row, string, unknown>({
  rows,
  columns,
  getRowId: (r) => r.id,
  onCellChange: (change) => {
    rows = rows.map((r) =>
      r.id === change.cell.rowId ? { ...r, [change.cell.columnId]: change.value } : r,
    );
    grid.updateView({ rows });
  },
  history: true,
});

const root = document.getElementById("grid-root")!;
const detachContainer = attachDataGridContainer(grid, root);
const stopAnnouncements = announceDataGrid(grid);

let cleanups: Array<() => void> = [];

function render() {
  for (const fn of cleanups) fn();
  cleanups = [];
  root.replaceChildren();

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
      cleanups.push(attachDataGridCell(grid, cell, td));

      if (editing && editing.cell.rowId === row.id && editing.cell.columnId === col.id) {
        const input = document.createElement("input");
        input.value = String(editing.draftValue ?? "");
        const sessionId = editing.sessionId;
        input.addEventListener("input", () => grid.updateDraft(sessionId, input.value));
        input.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            void grid.commitEdit(sessionId);
          } else if (e.key === "Escape") {
            e.preventDefault();
            grid.cancelEdit(sessionId);
          }
        });
        td.appendChild(input);
        cleanups.push(attachDataGridEditor(grid, cell, input));
      } else {
        td.textContent = String(row[col.accessorKey]);
      }
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  root.appendChild(table);
}

const unsubscribe = grid.subscribe(render);
render();

// On teardown:
// unsubscribe();
// for (const fn of cleanups) fn();
// detachContainer();
// stopAnnouncements();
// grid.dispose();
```

## Key API Notes

- `attachDataGridEditor(grid, cell, input)` takes **3 arguments** (`grid`, `cell`, `editorElement`).
- `grid.updateDraft(sessionId, value)`, `grid.commitEdit(sessionId)`, and `grid.cancelEdit(sessionId)` all require the active `sessionId`.
- Build DOM safely using `document.createElement` and `textContent` (never `innerHTML` or `style.cssText`).
- For 1,000+ rows, slice only the visible row window before appending `<tr>` elements.

## Examples & AI Skill

- Runnable 3-tab showcase (Prebuilt-style Orders, Base Custom + Zod Validation, 1,000+ Row Windowed Benchmark): [`examples/vanilla`](https://github.com/zealakit/datagrid/tree/main/examples/vanilla) (`pnpm dev:vanilla`)
- Complete AI & professional contract: [`skills/datagrid-vanilla.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vanilla.md)

## License

MIT
