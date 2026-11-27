<script lang="ts">
  import {
    Grid,
    GridHeader,
    GridHeaderRow,
    GridCornerHeader,
    GridColumnHeader,
    GridSelectableColumnHeader,
    GridRowHeader,
    GridColumnResizeHandle,
    GridRowResizeHandle,
    GridBody,
    GridRow,
    GridCell,
    DataGridEditor,
  } from "../src/index.js";
  import type { AnyGrid } from "../src/context.js";

  type Props = { readonly grid: AnyGrid };
  let { grid }: Props = $props();
</script>

<Grid instance={grid} aria-label="Fixture" rowCount={1} columnCount={1}>
  <GridHeader>
    <GridHeaderRow rowIndex={1}>
      <GridCornerHeader />
      <GridColumnHeader colIndex={1} sortDirection="asc">Name</GridColumnHeader>
      <GridSelectableColumnHeader columnId="name">Sel</GridSelectableColumnHeader>
      <GridColumnResizeHandle />
    </GridHeaderRow>
  </GridHeader>
  <GridBody>
    <GridRow rowIndex={2}>
      <GridRowHeader rowId={1}>1</GridRowHeader>
      <GridRowResizeHandle />
      <GridCell rowId={1} columnId="name" rowIndex={2} colIndex={1}>
        {#snippet children({ state, cell })}
          {#if state.editing}
            <DataGridEditor {cell} />
          {:else}
            <span>{String(state.value)}</span>
          {/if}
        {/snippet}
      </GridCell>
    </GridRow>
  </GridBody>
</Grid>
