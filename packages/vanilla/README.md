# @zealakit/datagrid-vanilla

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Framework-free DOM adapter for Zealakit Data Grid (Zealagrid): imperative grid creation, DOM container/cell/editor attachment, accessible announcements, clipboard, history, and export utilities with zero UI framework dependencies.

## Quick Install

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-vanilla @zealakit/ui-engine
```

## Quick Start

```ts
import {
  announceDataGrid,
  attachDataGridCell,
  attachDataGridContainer,
  createDataGrid,
} from "@zealakit/datagrid-vanilla";

const grid = createDataGrid({
  rows: [{ id: "1", name: "Ada Lovelace", amount: 420 }],
  columns: [
    { id: "name", getValue: (r) => r.name },
    { id: "amount", getValue: (r) => r.amount },
  ],
  getRowId: (r) => r.id,
});

const root = document.getElementById("grid-root")!;
const detachContainer = attachDataGridContainer(root, { grid });
const stopAnnouncements = announceDataGrid(grid);
```

## Documentation

- **Full Overview:**
  - [English](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.en-US.md)
  - [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.vi-VN.md)
  - [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.zh-CN.md)
  - [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.ru-RU.md)
  - [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.es-ES.md)
  - [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.ja-JP.md)
  - [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.lo-LA.md)
  - [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.fr-FR.md)
  - [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.de-DE.md)
- **Main Docs:** [Zealakit Data Grid](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.en-US.md)
- **Examples:** [`examples/vanilla`](https://github.com/zealakit/datagrid/tree/main/examples/vanilla)
- **AI Skill:** [`skills/datagrid-vanilla.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vanilla.md)

## License

MIT
