<script lang="ts">
  import type { Snippet } from "svelte";

  type Props = {
    readonly as?: string;
    readonly rowIndex?: number;
    readonly children?: Snippet;
    readonly [key: string]: unknown;
  };

  let { as = "div", rowIndex = 1, children, ...rest }: Props = $props();
</script>

<svelte:element this={as} role="row" aria-rowindex={rowIndex} data-grid-header-row="" {...rest}>
  {@render children?.()}
</svelte:element>
