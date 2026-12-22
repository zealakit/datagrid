<script lang="ts">
  import type { Snippet } from "svelte";

  type Props = {
    readonly as?: string;
    readonly rowIndex?: number;
    readonly children?: Snippet;
    readonly [key: string]: unknown;
  };

  let { as = "div", rowIndex, children, ...rest }: Props = $props();
</script>

<svelte:element
  this={as}
  role="row"
  aria-rowindex={
    rowIndex !== undefined && Number.isInteger(rowIndex) && rowIndex >= 1 ? rowIndex : undefined
  }
  {...rest}
>
  {@render children?.()}
</svelte:element>
