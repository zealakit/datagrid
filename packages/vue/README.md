# @zealakit/datagrid-vue

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Vue 3 adapter for Zealakit Data Grid (Zealagrid): prebuilt `<DataGrid>`, composable Base `<Grid*>` components, and reactive Composition API composables over the shared headless engine.

## Installation

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-vue @zealakit/ui-engine
```

Peer dependencies: `vue` (`^3.5.0`), `@zealakit/datagrid`, and `@zealakit/ui-engine`.

## Quick Usage

```vue
<script setup lang="ts">
import { DataGrid } from "@zealakit/datagrid-vue";
</script>

<template>
  <DataGrid
    :rows="rows"
    :columns="columns"
    :get-row-id="(r) => r.id"
    :on-cell-change="handleCellChange"
    aria-label="Orders"
  />
</template>
```

## Documentation

- **Full Overview:**
  - [English](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.en-US.md)
  - [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.vi-VN.md)
  - [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.zh-CN.md)
  - [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.ru-RU.md)
  - [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.es-ES.md)
  - [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.ja-JP.md)
  - [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.lo-LA.md)
  - [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.fr-FR.md)
  - [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.de-DE.md)

## License

MIT
