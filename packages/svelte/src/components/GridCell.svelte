<script lang="ts">
  import type { Snippet } from "svelte";
  import type { CellSnapshot } from "@zealakit/datagrid-dom/state/cell-state";
  import type { DataGridCellAddress } from "@zealakit/datagrid-dom/types/index";
  import { dataGridCellAction } from "../actions.js";
  import { getDataGridContext } from "../context.js";
  import { dataGridCell } from "../readers.js";

  type Props = {
    readonly rowId: unknown;
    readonly columnId: unknown;
    readonly as?: string;
    readonly children?: Snippet<
      [{ readonly state: CellSnapshot; readonly cell: DataGridCellAddress<unknown, unknown> }]
    >;
    readonly [key: string]: unknown;
  };

  let { rowId, columnId, as = "div", children, ...rest }: Props = $props();
  const grid = getDataGridContext();
  if (!grid) {
    throw new Error("GridCell must be rendered inside <Grid>.");
  }

  // svelte-ignore state_referenced_locally
  const reader = dataGridCell(grid, { rowId, columnId });
  const cell = $derived({ rowId, columnId });
</script>

<svelte:element this={as} use:dataGridCellAction={{ grid, cell }} {...rest}>
  {@render children?.({ state: reader.state, cell })}
</svelte:element>
