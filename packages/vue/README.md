# @zealakit/datagrid-vue

Vue 3 adapter for Zealakit Data Grid (Zealagrid). **Private and unpublished for now**: it passes the shared
adapter conformance suite, but there is no Prebuilt `<DataGrid>` yet and the package is not built for publishing.

The grid instance is the same framework-free runtime the React adapter uses; this package adds Vue
reactivity (readonly refs over the store), attribute helpers and slot-based Base components.

```vue
<script setup lang="ts">
import { Grid, GridRow, GridCell, DataGridEditor, createDataGrid } from "@zealakit/datagrid-vue";

const grid = createDataGrid({ rows, columns, getRowId: (row) => row.id }); // once, outside setup
</script>

<template>
  <Grid :instance="grid" as="table" :row-count="rows.length" :column-count="columns.length">
    <GridRow v-for="(row, index) in rows" :key="row.id" as="tr" :row-index="index + 1">
      <GridCell v-for="column in columns" :key="column.id" as="td" :row-id="row.id" :column-id="column.id" v-slot="{ state, cell }">
        <DataGridEditor v-if="state.editing" :cell="cell" />
        <template v-else>{{ column.getValue(row) }}</template>
      </GridCell>
    </GridRow>
  </Grid>
</template>
```

- **Composables** (readonly refs, unsubscribed with the effect scope): `useDataGridState`, `useDataGridView`,
  `useDataGridEditing`, `useDataGridRange`, `useDataGridCell(grid, cell)` (`state`, `cellAttrs`, `registerCell`),
  `useDataGridContainer`, `useDataGridKeyboard`, `useStoreRef`; `getDataGridCellAttrs(snapshot)` for plain attrs.
- **Components**: `Grid` (container attrs, keyboard, pointer range selection with a cleaned-up window drag,
  browser copy/cut/paste events), `GridRow`, `GridCell` (default slot gets `{ state, cell }`), `DataGridEditor`.
- Roving tabindex, `aria-selected`, `data-active|selected|in-range|editing|loading`, range edges and pins use the
  same attributes as React. Editors are Vue components receiving `value`, `setValue`, `commit`, `cancel`,
  `registerFocusTarget`, `a11y`, …; unmounting an editor never commits or cancels.
- SSR-safe (Nuxt): nothing touches the DOM during setup.
- `fromTanStackTable(table).sync()` binds a TanStack Table (pick one row model).
- Not yet: Prebuilt `<DataGrid>`, virtualizer composable, layout/export helpers re-exports, published build.
