<script lang="ts">
  import type { Snippet } from "svelte";

  type Props = {
    readonly as?: string;
    readonly colIndex?: number;
    readonly sortDirection?: "asc" | "desc";
    readonly children?: Snippet;
    readonly [key: string]: unknown;
  };

  let { as = "div", colIndex, sortDirection, children, ...rest }: Props = $props();
  const ariaSort = $derived(
    sortDirection === "asc" ? "ascending" : sortDirection === "desc" ? "descending" : undefined,
  );
</script>

<svelte:element
  this={as}
  role="columnheader"
  aria-colindex={colIndex}
  aria-sort={ariaSort}
  {...rest}
>
  {@render children?.()}
</svelte:element>
