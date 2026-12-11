# @zealakit/datagrid-react

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.en-US.md) · [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.vi-VN.md) · [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.zh-CN.md) · [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.ru-RU.md) · [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.es-ES.md) · [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.ja-JP.md) · [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.lo-LA.md) · [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.fr-FR.md) · [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.de-DE.md)

React adapter for Zealakit Data Grid (Zealagrid): prebuilt `<DataGrid>`, composable Base `<Grid*>` components, and reactive hooks over the shared headless engine.

> **Note**
> Ships zero required CSS themes and never mutates your `rows`. `@zealakit/ui-engine` is used strictly for accessible live-region announcements and Escape/overlay stacking.

## Quick Install & Usage

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-react @zealakit/ui-engine
```

Peer dependencies: `react` (`^18.0.0 || ^19.0.0`), `react-dom` (`^18.0.0 || ^19.0.0`), `@zealakit/datagrid`, and `@zealakit/ui-engine`.

```tsx
import { DataGrid } from "@zealakit/datagrid-react";

<DataGrid
  rows={rows}
  columns={columns}
  getRowId={(row) => row.id}
  onCellChange={handleCellChange}
  aria-label="Data grid"
/>;
```

---

### 👉 [Read full documentation](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.en-US.md)

---

## License

MIT. See [LICENSE](https://github.com/zealakit/datagrid/blob/main/LICENSE).
