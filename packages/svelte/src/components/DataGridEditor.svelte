<script lang="ts">
  import type { Component } from "svelte";
  import { createLayer } from "@zealakit/ui-engine";
  import { cellAddressesEqual } from "@zealakit/datagrid/foundation";
  import { getInternal } from "@zealakit/datagrid-dom/shared/internal";
  import type { DataGridCellAddress } from "@zealakit/datagrid-dom/types/index";
  import { getDataGridContext, type AnyGrid } from "../context.js";
  import { getDataGridEditorBindings } from "../editor.js";
  import { dataGridEditing } from "../readers.js";

  type Props = {
    readonly cell: DataGridCellAddress<unknown, unknown>;
    readonly grid?: AnyGrid;
  };

  let { cell, grid: gridProp }: Props = $props();
  const fallbackGrid = getDataGridContext();
  const grid = $derived.by(() => {
    const resolved = gridProp ?? fallbackGrid;
    if (!resolved) {
      throw new Error("DataGridEditor needs a grid (inside <Grid> or via `grid`).");
    }
    return resolved;
  });

  const editing = $derived(dataGridEditing(grid));
  const isEditing = $derived(
    editing.current !== null && cellAddressesEqual(editing.current.cell, cell),
  );
  const bindings = $derived(editing.current ? getDataGridEditorBindings(grid, cell) : null);

  function cancelActiveEdit(): void {
    const current = grid.getState().editing;
    if (current && cellAddressesEqual(current.cell, cell)) {
      const res = grid.cancelEdit(current.id);
      if (res.status === "cancelled") {
        void getInternal(grid).focus.requestFocus(cell, "restore");
      }
    }
  }

  function layerAction(node: HTMLElement): { destroy(): void } {
    const layer = createLayer({
      element: node,
      modal: false,
      dismiss: { escapeKey: true, outsidePress: false },
      onDismiss: cancelActiveEdit,
    });
    return {
      destroy() {
        layer.release();
      },
    };
  }

  function fallbackFocusAction(node: HTMLElement): { destroy(): void } {
    const layer = createLayer({
      element: node,
      modal: false,
      dismiss: { escapeKey: true, outsidePress: false },
      onDismiss: cancelActiveEdit,
    });
    const internal = getInternal(grid);
    const unregister = internal.focus.registerCell(cell, node);
    queueMicrotask(() => {
      if (node.isConnected) {
        node.focus({ preventScroll: true });
      }
    });
    return {
      destroy() {
        unregister();
        layer.release();
      },
    };
  }
</script>

{#if isEditing && bindings}
  {@const EditorComp = bindings.component as Component<Record<string, unknown>>}
  <div use:layerAction style:display="contents">
    <EditorComp {...bindings.props} />
  </div>
{:else if isEditing && editing.current}
  {@const session = editing.current}
  {@const errorId = `data-grid-error-${String(session.id)}`}
  <input
    use:fallbackFocusAction
    aria-invalid={session.error?.phase === "validation"}
    aria-busy={session.status !== "editing" ? true : undefined}
    aria-describedby={session.error ? errorId : undefined}
    value={session.draftValue == null ? "" : String(session.draftValue)}
    oninput={(e) => grid.updateDraft(session.id, (e.currentTarget as HTMLInputElement).value)}
    onkeydown={(e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        void grid.commitEdit(session.id);
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        void grid.cancelEdit(session.id);
      }
    }}
  />
{/if}
