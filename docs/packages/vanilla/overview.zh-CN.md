# @zealakit/datagrid-vanilla

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Zealakit Data Grid（Zealagrid）的无框架原生 DOM 适配器：命令式网格创建、容器/单元格/编辑器 DOM 绑定、无障碍播报、剪贴板、撤销/重做历史与导出工具，零 UI 框架依赖。

## Installation

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-vanilla @zealakit/ui-engine
```

- **Peer dependencies：** `@zealakit/ui-engine`（`^1.0.0-beta.3`）。
- `@zealakit/datagrid` 与 `@zealakit/ui-engine` 均声明为 peer dependencies。
- 所有导出均来自 `"@zealakit/datagrid-vanilla"`（不支持子路径导入）。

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

- `attachDataGridEditor(grid, cell, input)` 接收 **3 个参数**（`grid`、`cell`、`editorElement`）。
- `grid.updateDraft(sessionId, value)`、`grid.commitEdit(sessionId)` 和 `grid.cancelEdit(sessionId)` 均需传入当前会话的 `sessionId`。
- 请使用 `document.createElement` 与 `textContent` 安全构建 DOM（切勿使用 `innerHTML` 或 `style.cssText`）。
- 面对 1,000+ 行数据时，请先按视口切片（windowed rows）再挂载 `<tr>` 节点。

## Examples & AI Skill

- 可运行三标签页示例（预构建风格订单、自定义单元格 + Zod 校验、1,000+ 行窗口化基准）：[`examples/vanilla`](https://github.com/zealakit/datagrid/tree/main/examples/vanilla)（`pnpm dev:vanilla`）
- 完整 AI 与专业契约：[`skills/datagrid-vanilla.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vanilla.md)

## License

MIT
