# @zealakit/datagrid

The framework-agnostic, headless Zealakit Data Grid (Zealagrid) core engine. There is no DOM, no React, no Vue, no Svelte in here — only state, commands, and subscriptions.

## Installation

```bash
pnpm add @zealakit/datagrid
```

If you are using a framework adapter (`@zealakit/datagrid-react`, `@zealakit/datagrid-vue`, `@zealakit/datagrid-svelte`, or `@zealakit/datagrid-vanilla`), install `@zealakit/datagrid` alongside your adapter and `@zealakit/ui-engine`.

## Quick Usage

```ts
import { createGridStore } from "@zealakit/datagrid";

const store = createGridStore({
  rows,
  columns,
  getRowId,
  validateEdit,
  commitEdit,
  commitCellChanges,
});

store.selectCell({ rowId: 1, columnId: "name" });
store.getState(); // immutable snapshot
```

## Documentation

- **Full Overview:**
  - [English](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.en-US.md)
  - [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.vi-VN.md)
  - [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.zh-CN.md)
  - [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.ru-RU.md)
  - [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.es-ES.md)
  - [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.ja-JP.md)
  - [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.lo-LA.md)
  - [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.fr-FR.md)
  - [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.de-DE.md)

## License

MIT
