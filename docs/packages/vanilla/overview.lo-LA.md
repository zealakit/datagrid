# @zealakit/datagrid-vanilla

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Adapter DOM ທີ່ບໍ່ຕ້ອງໃຊ້ framework ສຳລັບ Zealakit Data Grid (Zealagrid): ການສ້າງ grid ແບບ imperative, ການຕິດຕັ້ງ DOM container/cell/editor, ການປະກາດເພື່ອການເຂົ້າເຖິງ (accessibility), clipboard, ປະຫວັດ undo/redo ແລະ ເຄື່ອງມືສົ່ງອອກຂໍ້ມູນ ໂດຍບໍ່ມີການເພິ່ງພາ UI framework ໃດໆ.

## Installation

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-vanilla @zealakit/ui-engine
```

- **Peer dependencies:** `@zealakit/ui-engine` (`^1.0.0-beta.2`).
- `@zealakit/datagrid` ແລະ `@zealakit/ui-engine` ຖືກປະກາດເປັນ peer dependencies.
- ໃຫ້ import ທຸກຢ່າງຈາກ `"@zealakit/datagrid-vanilla"` (ບໍ່ມີການ import ແບບ subpath).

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
  { id: "name", getValue: (r: Row) => r.name },
  { id: "amount", getValue: (r: Row) => r.amount },
];

const grid = createDataGrid<Row, string, string>({
  rows,
  columns,
  getRowId: (r) => r.id,
  commitEdit: (change) => {
    rows = rows.map((r) =>
      r.id === change.cell.rowId ? { ...r, [change.cell.columnId]: change.value } : r,
    );
    grid.updateView({ rows });
  },
  history: {},
});

const root = document.getElementById("grid-root")!;
const detachContainer = attachDataGridContainer(root, { grid });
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
      cleanups.push(attachDataGridCell(td, { grid, cell }));

      if (editing && editing.cell.rowId === row.id && editing.cell.columnId === col.id) {
        const input = document.createElement("input");
        input.value = String(editing.draftValue ?? "");
        const sessionId = editing.id;
        input.addEventListener("input", () => grid.updateDraft(sessionId, input.value));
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
        cleanups.push(attachDataGridEditor(grid, cell, input));
      } else {
        td.textContent = String(col.getValue(row) ?? "");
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

- `attachDataGridEditor(grid, cell, input)` ຮັບ **3 arguments** (`grid`, `cell`, `editorElement`).
- `grid.updateDraft(sessionId, value)`, `grid.commitEdit(sessionId)`, ແລະ `grid.cancelEdit(sessionId)` ທັງໝົດຕ້ອງການ `sessionId` ທີ່ກຳລັງເຮັດວຽກຢູ່.
- ສ້າງ DOM ຢ່າງປອດໄພໂດຍໃຊ້ `document.createElement` ແລະ `textContent` (ຫ້າມໃຊ້ `innerHTML` ຫຼື `style.cssText`).
- ສຳລັບ 1,000+ ແຖວ, ໃຫ້ຕັດສະເພາະຊ່ວງແຖວທີ່ເບິ່ງເຫັນໄດ້ (visible row window) ກ່ອນຈະເພີ່ມ `<tr>` ລົງໃນ DOM.

## Examples & AI Skill

- ຕົວຢ່າງ 3 ແທັບທີ່ສາມາດລັນໄດ້ (Prebuilt-style Orders, Base Custom + Zod Validation, Benchmark 1,000+ ແຖວແບບ Windowed): [`examples/vanilla`](https://github.com/zealakit/datagrid/tree/main/examples/vanilla) (`pnpm dev:vanilla`)
- ຂໍ້ກຳນົດສຳລັບ AI ແລະ ມືອາຊີບສະບັບສົມບູນ: [`skills/datagrid-vanilla.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vanilla.md)

## License

MIT
