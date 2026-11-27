<script lang="ts">
  import type { Snippet } from "svelte";

  type Props = {
    readonly as?: string;
    readonly label?: string;
    readonly children?: Snippet;
    readonly [key: string]: unknown;
  };

  let { as = "button", label = "Resize column", children, ...rest }: Props = $props();
  const nativeButton = $derived(as === "button");
</script>

<svelte:element
  this={as}
  role="separator"
  aria-orientation="vertical"
  aria-label={label}
  data-grid-column-resize-handle=""
  {...(nativeButton ? { type: "button" } : {})}
  {...rest}
>
  {@render children?.()}
</svelte:element>
