<script lang="ts">
  import type { Snippet } from "svelte";
  import { getDataGridContext, type AnyGrid } from "../context.js";

  type Props = {
    readonly instance?: AnyGrid;
    readonly rowId?: unknown;
    readonly as?: string;
    readonly children?: Snippet;
    readonly [key: string]: unknown;
  };

  let { instance, rowId, as = "div", children, ...rest }: Props = $props();
  const grid = instance ?? getDataGridContext();
</script>

<svelte:element
  this={as}
  role="rowheader"
  onclick={() => {
    if (grid && rowId !== undefined) {
      grid.selectRow(rowId);
    }
  }}
  {...rest}
>
  {@render children?.()}
</svelte:element>
