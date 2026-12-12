# @zealakit/datagrid

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.en-US.md) · [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.vi-VN.md) · [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.zh-CN.md) · [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.ru-RU.md) · [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.es-ES.md) · [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.ja-JP.md) · [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.lo-LA.md) · [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.fr-FR.md) · [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.de-DE.md)

Framework-agnostic, headless Zealakit Data Grid (Zealagrid) core engine — state, commands, and subscriptions with zero DOM or UI framework dependencies.

> **Note**
> `@zealakit/datagrid` never mutates your `rows` and ships zero CSS. For framework UI bindings, install `@zealakit/datagrid` alongside your framework adapter (`react`, `vue`, `svelte`, or `vanilla`) and `@zealakit/ui-engine`.

## Quick Install & Usage

```bash
pnpm add @zealakit/datagrid
```

```ts
import { createGridStore } from "@zealakit/datagrid";

const store = createGridStore({
  rows,
  columns,
  getRowId: (row) => row.id,
});
```

---

### 👉 [Read full documentation](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.en-US.md)

---

## License

MIT. See [LICENSE](https://github.com/zealakit/datagrid/blob/main/LICENSE).
