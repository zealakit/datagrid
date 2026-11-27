<script lang="ts">
  import { onDestroy } from "svelte";
  import type { Snippet } from "svelte";
  import { resolveDataGridMessages, type DataGridMessages } from "@zealakit/datagrid-dom/shared/messages";
  import type { DataGridCellChange, DataGridColumn } from "@zealakit/datagrid-dom/types/index";
  import type { AnyGrid } from "../context.js";
  import { createDataGrid } from "../create-data-grid.js";
  import { dataGridView } from "../readers.js";
  import { dataGridAnnouncements } from "../readers-extra.js";
  import Grid from "./Grid.svelte";
  import GridHeader from "./GridHeader.svelte";
  import GridHeaderRow from "./GridHeaderRow.svelte";
  import GridColumnHeader from "./GridColumnHeader.svelte";
  import GridBody from "./GridBody.svelte";
  import GridRow from "./GridRow.svelte";
  import GridCell from "./GridCell.svelte";
  import DataGridEditor from "./DataGridEditor.svelte";

  export type SvelteDataGridColumn<TRow = unknown, TRowId = unknown, TColumnId = string> =
    DataGridColumn<TRow, TRowId, TColumnId> & {
      readonly header?: string;
      readonly editable?: boolean;
    };

  type Props = {
    readonly instance?: AnyGrid;
    readonly rows?: readonly unknown[];
    readonly columns?: readonly SvelteDataGridColumn<unknown, unknown, unknown>[];
    readonly getRowId?: (row: unknown) => unknown;
    readonly onCellChange?: (change: DataGridCellChange<unknown, unknown, unknown>) => void;
    readonly ariaLabel?: string;
    readonly messages?: Partial<DataGridMessages>;
    readonly cell?: Snippet<[{ readonly row: unknown; readonly column: SvelteDataGridColumn<unknown, unknown, unknown>; readonly value: unknown }]>;
    readonly header?: Snippet<[{ readonly column: SvelteDataGridColumn<unknown, unknown, unknown> }]>;
  };

  let {
    instance,
    rows = [],
    columns = [],
    getRowId = (row: { readonly id?: unknown }) => row.id,
    onCellChange,
    ariaLabel,
    messages,
    cell: cellSnippet,
    header: headerSnippet,
  }: Props = $props();

  const resolvedGrid: AnyGrid =
    // svelte-ignore state_referenced_locally
    instance ??
    // svelte-ignore state_referenced_locally
    createDataGrid({
      rows,
      columns,
      getRowId,
      commitEdit: onCellChange
        ? (ctx) => {
            onCellChange({
              cell: ctx.cell,
              row: ctx.row,
              column: ctx.column,
              previousValue: ctx.previousValue,
              value: ctx.value,
            });
          }
        : undefined,
    });

  $effect(() => {
    if (!instance) {
      resolvedGrid.updateView({ rows, columns });
    }
  });

  const announcements = dataGridAnnouncements(resolvedGrid);
  const view = dataGridView(resolvedGrid);
  const msg = $derived(resolveDataGridMessages(messages));
  const cols = $derived(
    view.current.columns as readonly SvelteDataGridColumn<unknown, unknown, unknown>[],
  );

  onDestroy(() => {
    announcements.dispose();
    if (!instance) {
      resolvedGrid.dispose();
    }
  });
</script>

{#if cols.length === 0}
  <div role="status">{msg.noColumns}</div>
{:else}
  <Grid
    instance={resolvedGrid}
    rowCount={view.current.rows.length + 1}
    columnCount={cols.length}
    aria-label={ariaLabel}
  >
    <GridHeader>
      <GridHeaderRow rowIndex={1}>
        {#each cols as col, idx (col.id)}
          <GridColumnHeader colIndex={idx + 1}>
            {#if headerSnippet}
              {@render headerSnippet({ column: col })}
            {:else}
              {col.header ?? String(col.id)}
            {/if}
          </GridColumnHeader>
        {/each}
      </GridHeaderRow>
    </GridHeader>
    <GridBody>
      {#if view.current.rows.length === 0}
        <div role="status">{msg.noRows}</div>
      {:else}
        {#each view.current.rows as row, rIndex (view.current.rowIds[rIndex])}
          {@const rowId = view.current.rowIds[rIndex]}
          <GridRow rowIndex={rIndex + 2}>
            {#each cols as col (`${String(rowId)}:${String(col.id)}`)}
              <GridCell {rowId} columnId={col.id}>
                {#snippet children({ state, cell })}
                  {#if state.editing}
                    <DataGridEditor {cell} />
                  {:else if cellSnippet}
                    {@render cellSnippet({ row, column: col, value: col.getValue(row) })}
                  {:else}
                    {String(col.getValue(row) ?? "")}
                  {/if}
                {/snippet}
              </GridCell>
            {/each}
          </GridRow>
        {/each}
      {/if}
    </GridBody>
  </Grid>
{/if}
