<script lang="ts">
  import type { Snippet } from "svelte";
  import type { DataGridKeyboardOptions } from "@zealakit/datagrid-dom/types/index";
  import { dataGridContainer } from "../actions.js";
  import { setDataGridContext, type AnyGrid } from "../context.js";

  type Props = {
    readonly instance: AnyGrid;
    readonly as?: string;
    readonly rowCount?: number;
    readonly columnCount?: number;
    readonly keyboardOptions?: DataGridKeyboardOptions<never, never>;
    readonly children?: Snippet;
    readonly [key: string]: unknown;
  };

  let {
    instance,
    as = "div",
    rowCount,
    columnCount,
    keyboardOptions,
    children,
    ...rest
  }: Props = $props();

  // svelte-ignore state_referenced_locally
  setDataGridContext(instance);
</script>

<svelte:element
  this={as}
  use:dataGridContainer={{ grid: instance, rowCount, columnCount, keyboardOptions }}
  {...rest}
>
  {@render children?.()}
</svelte:element>
