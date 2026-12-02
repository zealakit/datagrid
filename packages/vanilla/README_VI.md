# `@zealakit/datagrid-vanilla`

> [English](https://github.com/zealakit/datagrid/blob/main/packages/vanilla/README.md) · **Tiếng Việt** · [中文](https://github.com/zealakit/datagrid/blob/main/packages/vanilla/README_CN.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Adapter DOM thuần (không cần framework UI) cho Zealakit Data Grid (Zealagrid): khởi tạo grid mệnh lệnh, gắn container/ô/editor vào DOM, thông báo trợ năng, clipboard, lịch sử undo/redo và tiện ích xuất dữ liệu.

## Cài đặt

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-vanilla @zealakit/ui-engine
```

- **Peer dependencies:** `@zealakit/ui-engine` (`^1.0.0-beta.1`).
- `@zealakit/datagrid` và `@zealakit/ui-engine` là peer dependencies; `@zealakit/datagrid-dom` đã được đóng gói sẵn, không cần cài đặt riêng.
- Luôn import từ `"@zealakit/datagrid-vanilla"` (không dùng subpath import).

## Bắt đầu nhanh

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
```

## Lưu ý API quan trọng

- `attachDataGridEditor(grid, cell, input)` nhận **3 tham số** (`grid`, `cell`, `editorElement`).
- `grid.updateDraft(sessionId, value)`, `grid.commitEdit(sessionId)` và `grid.cancelEdit(sessionId)` đều yêu cầu truyền `sessionId` đang hoạt động.
- Tạo DOM an toàn bằng `document.createElement` và `textContent` (tuyệt đối không dùng `innerHTML` hay `style.cssText`).
- Với 1.000+ dòng, hãy cắt lát cửa sổ hiển thị (windowed rows) trước khi gắn `<tr>` vào DOM.

## Ví dụ & AI Skill

- Ứng dụng ví dụ 3 tab (Prebuilt-style Orders, Base Custom + Zod Validation, Benchmark 1.000+ dòng có cửa sổ cuộn): [`examples/vanilla`](https://github.com/zealakit/datagrid/tree/main/examples/vanilla) (`pnpm dev:vanilla`)
- Quy tắc đầy đủ cho AI & lập trình viên: [`skills/datagrid-vanilla.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vanilla.md)

## Giấy phép

MIT
