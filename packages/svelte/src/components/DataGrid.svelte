<script module lang="ts">
  import type { DataGridColumn } from "@zealakit/datagrid-dom/types/index";

  export type SvelteDataGridColumn<TRow = unknown, TRowId = unknown, TColumnId = string> =
    DataGridColumn<TRow, TRowId, TColumnId> & {
      readonly header?: string;
      readonly editable?: boolean;
    };
</script>

<script lang="ts">
  import { onDestroy } from "svelte";
  import type { Snippet } from "svelte";
  import { getInternal } from "@zealakit/datagrid-dom/shared/internal";
  import { formatDefaultAnnouncement } from "@zealakit/datagrid-dom/shared/announcements";
  import { resolveDataGridMessages, type DataGridMessages } from "@zealakit/datagrid-dom/shared/messages";
  import type { DataGridCellChange } from "@zealakit/datagrid-dom/types/index";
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

  const DEFAULT_MAX_SCROLL_SIZE = 10_000_000;

  function scaleFor(total: number, viewport: number, maxScrollSizeLimit: number): number {
    if (total <= maxScrollSizeLimit) {
      return 1;
    }

    return Math.max(1, (total - viewport) / Math.max(1, maxScrollSizeLimit - viewport));
  }

  type Props = {
    readonly instance?: AnyGrid;
    readonly rows?: readonly unknown[];
    readonly columns?: readonly SvelteDataGridColumn<unknown, unknown, unknown>[];
    readonly getRowId?: (row: unknown) => unknown;
    readonly onCellChange?: (change: DataGridCellChange<unknown, unknown, unknown>) => void;
    readonly onCellsChange?: (
      changes: readonly DataGridCellChange<unknown, unknown, unknown>[],
    ) => void | Promise<void>;
    readonly ariaLabel?: string;
    readonly messages?: Partial<DataGridMessages>;
    readonly virtualize?: boolean;
    readonly rowHeight?: number;
    readonly overscan?: number;
    readonly maxHeight?: number | string;
    readonly maxScrollSize?: number;
    readonly cell?: Snippet<[{ readonly row: unknown; readonly column: SvelteDataGridColumn<unknown, unknown, unknown>; readonly value: unknown }]>;
    readonly header?: Snippet<[{ readonly column: SvelteDataGridColumn<unknown, unknown, unknown> }]>;
  };

  let {
    instance,
    rows,
    columns,
    getRowId,
    onCellChange,
    onCellsChange,
    ariaLabel,
    messages,
    virtualize = false,
    rowHeight = 36,
    overscan = 5,
    maxHeight = 400,
    maxScrollSize = DEFAULT_MAX_SCROLL_SIZE,
    cell: cellSnippet,
    header: headerSnippet,
  }: Props = $props();

  // svelte-ignore state_referenced_locally
  if (
    instance !== undefined &&
    (rows !== undefined ||
      columns !== undefined ||
      getRowId !== undefined ||
      onCellChange !== undefined ||
      onCellsChange !== undefined)
  ) {
    throw new Error(
      "DataGrid accepts either an external `instance` or managed `rows`/`columns`/`getRowId` props, not both.",
    );
  }

  const resolvedRows = $derived(rows ?? []);
  const resolvedColumns = $derived(columns ?? []);
  const resolvedGetRowId =
    // svelte-ignore state_referenced_locally
    getRowId ?? ((row: unknown) => (row as { readonly id?: unknown }).id);

  const resolvedGrid: AnyGrid =
    // svelte-ignore state_referenced_locally
    instance ??
    // svelte-ignore state_referenced_locally
    createDataGrid({
      rows: resolvedRows,
      columns: resolvedColumns,
      getRowId: resolvedGetRowId,
      ...(onCellsChange || onCellChange
        ? {
            commitEdit: (ctx) => {
              const change: DataGridCellChange<unknown, unknown, unknown> = {
                cell: ctx.cell,
                row: ctx.row,
                column: ctx.column,
                previousValue: ctx.previousValue,
                value: ctx.value,
              };
              if (onCellChange) {
                return onCellChange(change);
              }
              return onCellsChange?.([change]);
            },
            commitCellChanges: async (changes) => {
              if (onCellsChange) {
                await onCellsChange(changes);
                return;
              }
              for (const change of changes) {
                await onCellChange?.(change);
              }
            },
          }
        : {}),
    });

  $effect(() => {
    if (!instance) {
      resolvedGrid.updateView({ rows: resolvedRows, columns: resolvedColumns });
    }
  });

  // svelte-ignore state_referenced_locally
  const announcements = dataGridAnnouncements(resolvedGrid, {
    format: (event) => formatDefaultAnnouncement(event, messages),
  });
  const view = dataGridView(resolvedGrid);
  const msg = $derived(resolveDataGridMessages(messages));
  const cols = $derived(
    view.current.columns as readonly SvelteDataGridColumn<unknown, unknown, unknown>[],
  );
  let scrollTop = $state(0);
  let scrollContainer = $state<HTMLElement | null>(null);
  const safeRowHeight = $derived(Math.max(1, rowHeight));
  const viewportHeight = $derived(
    typeof maxHeight === "number" ? maxHeight : Number.parseInt(maxHeight, 10) || 400,
  );
  const totalHeight = $derived(view.current.rows.length * safeRowHeight);
  const scale = $derived(scaleFor(totalHeight, viewportHeight, maxScrollSize));
  const range = $derived.by(() => {
    if (!virtualize) {
      return { start: 0, end: view.current.rows.length };
    }
    const virtualScroll = scrollTop * scale;
    return {
      start: Math.max(0, Math.floor(virtualScroll / safeRowHeight) - overscan),
      end: Math.min(
        view.current.rows.length,
        Math.ceil((virtualScroll + viewportHeight) / safeRowHeight) + overscan,
      ),
    };
  });
  const startIndex = $derived(range.start);
  const endIndex = $derived(range.end);
  const visibleRows = $derived(view.current.rows.slice(startIndex, endIndex));
  const topSpacerHeight = $derived(
    virtualize
      ? Math.max(0, startIndex * safeRowHeight - Math.round(scrollTop * (scale - 1)))
      : 0,
  );
  const bottomSpacerHeight = $derived(
    virtualize
      ? Math.max(
          0,
          Math.min(totalHeight, maxScrollSize) - topSpacerHeight - visibleRows.length * safeRowHeight,
        )
      : 0,
  );

  $effect(() => {
    if (!virtualize) {
      return;
    }
    const internal = getInternal(resolvedGrid);
    return internal.focus.setScrollToCell(({ cell }) => {
      const container = scrollContainer;
      const rowIndex = internal.store.getNavigationOrder().getRowIndex(cell.rowId);
      if (rowIndex < 0) {
        return;
      }
      const rh = safeRowHeight;
      const clientHeight =
        container && container.clientHeight > 0 ? container.clientHeight : viewportHeight;
      const rowScale = scaleFor(view.current.rows.length * rh, clientHeight, maxScrollSize);
      const currentTop = container ? container.scrollTop : scrollTop;
      const virtualScroll = currentTop * rowScale;
      const rowTop = rowIndex * rh;
      const rowBottom = rowTop + rh;
      let nextTop = currentTop;
      if (rowTop < virtualScroll) {
        nextTop = rowTop / rowScale;
      } else if (rowBottom > virtualScroll + clientHeight) {
        nextTop = (rowBottom - clientHeight) / rowScale;
      }
      if (nextTop !== currentTop) {
        if (container) {
          container.scrollTop = nextTop;
        }
        scrollTop = nextTop;
      }
    });
  });

  onDestroy(() => {
    announcements.dispose();
    if (!instance) {
      resolvedGrid.dispose();
    }
  });
</script>

{#if cols.length === 0}
  <div role="status">{msg.noColumns}</div>
{:else if virtualize}
  <div
    bind:this={scrollContainer}
    style:max-height={typeof maxHeight === "number" ? `${maxHeight}px` : maxHeight}
    style:overflow="auto"
    onscroll={(e) => {
      const nextScrollTop = (e.currentTarget as HTMLElement).scrollTop;
      const virtualScroll = nextScrollTop * scale;
      const nextStart = Math.max(0, Math.floor(virtualScroll / safeRowHeight) - overscan);
      const nextEnd = Math.min(
        view.current.rows.length,
        Math.ceil((virtualScroll + viewportHeight) / safeRowHeight) + overscan,
      );
      if (nextStart !== startIndex || nextEnd !== endIndex || scale > 1) {
        scrollTop = nextScrollTop;
      }
    }}
  >
    <Grid
      instance={resolvedGrid}
      rowCount={view.current.rows.length + 1}
      columnCount={cols.length}
      keyboardOptions={{ pageRowCount: Math.max(1, Math.floor(viewportHeight / safeRowHeight)) }}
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
          <div role="row" aria-rowindex={2}>
            <div role="gridcell" aria-colindex={1} aria-colspan={cols.length}>
              <div role="status">{msg.noRows}</div>
            </div>
          </div>
        {:else}
          {#if topSpacerHeight > 0}
            <div
              aria-hidden="true"
              data-grid-virtual-spacer="top"
              style:height={`${topSpacerHeight}px`}
              style:flex-shrink="0"
            ></div>
          {/if}
          {#each visibleRows as row, offset (view.current.rowIds[startIndex + offset])}
            {@const rIndex = startIndex + offset}
            {@const rowId = view.current.rowIds[rIndex]}
            <GridRow rowIndex={rIndex + 2} style={`height: ${safeRowHeight}px`}>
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
          {#if bottomSpacerHeight > 0}
            <div
              aria-hidden="true"
              data-grid-virtual-spacer="bottom"
              style:height={`${bottomSpacerHeight}px`}
              style:flex-shrink="0"
            ></div>
          {/if}
        {/if}
      </GridBody>
    </Grid>
  </div>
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
        <div role="row" aria-rowindex={2}>
          <div role="gridcell" aria-colindex={1} aria-colspan={cols.length}>
            <div role="status">{msg.noRows}</div>
          </div>
        </div>
      {:else}
        {#each visibleRows as row, offset (view.current.rowIds[startIndex + offset])}
          {@const rIndex = startIndex + offset}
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
