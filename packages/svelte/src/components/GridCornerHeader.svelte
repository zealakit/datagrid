<script lang="ts">
  import type { Snippet } from "svelte";
  import { getDataGridContext, type AnyGrid } from "../context.js";

  type Props = {
    readonly instance?: AnyGrid;
    readonly as?: string;
    readonly children?: Snippet;
    readonly [key: string]: unknown;
  };

  let { instance, as = "div", children, ...rest }: Props = $props();
  const grid = instance ?? getDataGridContext();
</script>

<svelte:element
  this={as}
  role="columnheader"
  onclick={() => grid?.selectAll()}
  {...rest}
>
  {@render children?.()}
</svelte:element>
