# @zealakit/datagrid-vanilla

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Zealakit Data Grid（Zealagrid）用のフレームワーク非依存 DOM アダプター：UI フレームワークへの依存ゼロで、命令的なグリッド作成、DOM コンテナー／セル／エディターのアタッチ、アクセシブルなアナウンス、クリップボード、履歴、エクスポートユーティリティを提供します。

## Installation

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-vanilla @zealakit/ui-engine
```

- **Peer dependencies:** `@zealakit/ui-engine`（`^1.0.0-beta.3`）。
- `@zealakit/datagrid` と `@zealakit/ui-engine` は peer dependencies として宣言されています。
- すべて `"@zealakit/datagrid-vanilla"` からインポートしてください（サブパスインポートはありません）。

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

- `attachDataGridEditor(grid, cell, input)` は **3 つの引数**（`grid`、`cell`、`editorElement`）を受け取ります。
- `grid.updateDraft(sessionId, value)`、`grid.commitEdit(sessionId)`、`grid.cancelEdit(sessionId)` にはすべてアクティブな `sessionId` が必要です。
- `document.createElement` と `textContent` を使って安全に DOM を構築してください（`innerHTML` や `style.cssText` は使用しないでください）。
- 1,000 行以上ある場合は、`<tr>` 要素を追加する前に表示対象の行ウィンドウのみをスライスしてください。

## Examples & AI Skill

- 実行可能な 3 タブショーケース（Prebuilt 風 Orders、Base Custom + Zod バリデーション、1,000+ 行ウィンドウベンチマーク）：[`examples/vanilla`](https://github.com/zealakit/datagrid/tree/main/examples/vanilla)（`pnpm dev:vanilla`）
- AI およびプロフェッショナル向けの完全なコントラクト：[`skills/datagrid-vanilla.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vanilla.md)

## License

MIT
