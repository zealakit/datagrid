# @zealakit/datagrid-svelte

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Svelte 5 adapter for Zealakit Data Grid (Zealagrid): prebuilt `<DataGrid>`, composable Base `<Grid*>` components, and reactive rune-backed readers built on the shared headless engine.

## Quick Install

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-svelte @zealakit/ui-engine
```

## Quick Start

```svelte
<script lang="ts">
  import { DataGrid } from "@zealakit/datagrid-svelte";

  type Row = { id: string; name: string; amount: number };

  let rows = $state<Row[]>([
    { id: "1", name: "Ada Lovelace", amount: 420 },
    { id: "2", name: "Grace Hopper", amount: 890 },
  ]);

  const columns = [
    { id: "name", header: "Name", getValue: (r: Row) => r.name, editable: true },
    { id: "amount", header: "Amount", getValue: (r: Row) => r.amount, editable: true },
  ];
</script>

<DataGrid {rows} {columns} getRowId={(r) => r.id} aria-label="Orders" />
```

## Documentation

- **Full Overview:**
  - [English](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.en-US.md)
  - [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.vi-VN.md)
  - [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.zh-CN.md)
  - [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.ru-RU.md)
  - [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.es-ES.md)
  - [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.ja-JP.md)
  - [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.lo-LA.md)
  - [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.fr-FR.md)
  - [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.de-DE.md)
- **Main Docs:** [Zealakit Data Grid](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.en-US.md)
- **Examples:** [`examples/svelte`](https://github.com/zealakit/datagrid/tree/main/examples/svelte)
- **AI Skill:** [`skills/datagrid-svelte.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-svelte.md)

## License

MIT
