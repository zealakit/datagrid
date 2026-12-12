# @zealakit/datagrid-svelte

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.en-US.md) · [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.vi-VN.md) · [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.zh-CN.md) · [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.ru-RU.md) · [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.es-ES.md) · [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.ja-JP.md) · [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.lo-LA.md) · [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.fr-FR.md) · [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.de-DE.md)

Svelte 5 adapter for Zealakit Data Grid (Zealagrid): prebuilt `<DataGrid>`, composable Base `<Grid*>` components, and reactive rune-backed readers built on the shared headless engine.

> **Note**
> Ships zero required CSS themes and never mutates your `rows`. `@zealakit/ui-engine` is used strictly for accessible live-region announcements and Escape/overlay stacking.

## Quick Install & Usage

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-svelte @zealakit/ui-engine
```

Peer dependencies: `svelte` (`^5.0.0`), `@zealakit/datagrid`, and `@zealakit/ui-engine`.

```svelte
<script lang="ts">
  import { DataGrid } from "@zealakit/datagrid-svelte";
</script>

<DataGrid {rows} {columns} getRowId={(row) => row.id} aria-label="Data grid" />
```

---

### 👉 [Read full documentation](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.en-US.md)

---

## License

MIT. See [LICENSE](https://github.com/zealakit/datagrid/blob/main/LICENSE).
