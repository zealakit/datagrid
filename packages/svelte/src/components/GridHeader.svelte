<script lang="ts">
  import type { Snippet } from "svelte";

  type Props = {
    readonly as?: string;
    readonly children?: Snippet;
    readonly [key: string]: unknown;
  };

  let { as = "div", children, ...rest }: Props = $props();
</script>

<svelte:element this={as} role="rowgroup" data-grid-header="" {...rest}>
  {@render children?.()}
</svelte:element>
