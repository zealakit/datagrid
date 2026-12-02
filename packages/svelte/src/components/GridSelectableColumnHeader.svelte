<script lang="ts">
  import type { Snippet } from "svelte";
  import { getDataGridContext, type AnyGrid } from "../context.js";

  type Props = {
    readonly instance?: AnyGrid;
    readonly columnId: unknown;
    readonly as?: string;
    readonly children?: Snippet;
    readonly [key: string]: unknown;
  };

  let { instance, columnId, as = "div", children, ...rest }: Props = $props();
  const grid = instance ?? getDataGridContext();
</script>

<svelte:element
  this={as}
  role="columnheader"
  tabindex={-1}
  onclick={() => grid?.selectColumn(columnId)}
  {...rest}
>
  {@render children?.()}
</svelte:element>
