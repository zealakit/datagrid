<script lang="ts">
  import type { Snippet } from "svelte";

  type Props = {
    readonly as?: string;
    readonly label?: string;
    readonly children?: Snippet;
    readonly [key: string]: unknown;
  };

  let { as = "button", label = "Resize row", children, ...rest }: Props = $props();
  const nativeButton = $derived(as === "button");
</script>

<svelte:element
  this={as}
  role="separator"
  aria-orientation="horizontal"
  aria-label={label}
  data-grid-row-resize-handle=""
  {...(nativeButton ? { type: "button" } : {})}
  {...rest}
>
  {@render children?.()}
</svelte:element>
