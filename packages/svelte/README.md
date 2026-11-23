# @zealakit/datagrid-svelte

Svelte 5 adapter for Zealakit Data Grid (Zealagrid). **Private and unpublished for now**: it passes the shared
adapter conformance suite. It ships readers, actions and editor bindings as plain TypeScript (no `.svelte`
components yet), so it works with runes without a compiler step of its own.

```svelte
<script lang="ts">
  import { createDataGrid, dataGridCell, dataGridCellAction, dataGridContainer, dataGridEditing } from "@zealakit/datagrid-svelte";

  const grid = createDataGrid({ rows, columns, getRowId: (row) => row.id }); // once
  const editing = dataGridEditing(grid);
</script>

<div role="grid" use:dataGridContainer={{ grid, rowCount: rows.length, columnCount: columns.length }}>
  {#each rows as row, index}
    <div role="row" aria-rowindex={index + 1}>
      {#each columns as column}
        <div use:dataGridCellAction={{ grid, cell: { rowId: row.id, columnId: column.id } }}>
          {column.getValue(row)}
        </div>
      {/each}
    </div>
  {/each}
</div>
```

- **Readers** (`createSubscriber` based; reading `.current` inside `$derived`/`$effect`/template subscribes that
  reaction): `dataGridState`, `dataGridView`, `dataGridEditing`, `dataGridRange`, `dataGridCell(grid, cell)`
  (`state`, `attrs`; only that cell's own changes invalidate it).
- **Actions**: `use:dataGridContainer` (role/ARIA attributes, focus-fallback registration, keyboard bridge,
  pointer range selection, clipboard events) and `use:dataGridCellAction` (roving tabindex and state attributes,
  focus registration, focus fallback when a focused cell is destroyed; it keeps working without reactivity).
- **Editors**: `getDataGridEditorBindings(grid, cell)` returns `null` unless that cell is being edited, otherwise
  `{ component, props, focusTarget }` to spread into the column's editor component. Unmounting never commits.
- `fromTanStackTable(table).sync()` binds a TanStack Table (pick one row model).
- Not yet: `.svelte` Base/Prebuilt components with snippets, virtualizer reader, published build.
