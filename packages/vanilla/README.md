# @zealakit/datagrid-vanilla

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.en-US.md) · [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.vi-VN.md) · [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.zh-CN.md) · [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.ru-RU.md) · [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.es-ES.md) · [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.ja-JP.md) · [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.lo-LA.md) · [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.fr-FR.md) · [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.de-DE.md)

Framework-free DOM adapter for Zealakit Data Grid (Zealagrid): imperative grid creation, DOM container/cell/editor attachment, accessible announcements, clipboard, history, and export utilities with zero UI framework dependencies.

> **Note**
> Ships zero required CSS themes and never mutates your `rows`. `@zealakit/ui-engine` is used strictly for accessible live-region announcements and Escape/overlay stacking.

## Quick Install & Usage

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-vanilla @zealakit/ui-engine
```

```ts
import { createDataGrid } from "@zealakit/datagrid-vanilla";

const grid = createDataGrid({
  rows,
  columns,
  getRowId: (row) => row.id,
});
```

---

### 👉 [Read full documentation](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.en-US.md)

---

## License

MIT. See [LICENSE](https://github.com/zealakit/datagrid/blob/main/LICENSE).
