import { cellAddressesEqual } from "@zealakit/datagrid-core/foundation";
import { getInternal } from "@zealakit/datagrid-dom/shared/internal";
import type {
  DataGrid,
  DataGridCellAddress,
  DataGridColumn,
  DataGridEditorA11y,
} from "@zealakit/datagrid-dom/types/index";

// oxlint-disable-next-line typescript/no-explicit-any -- generic over the application's IDs
type AnyGrid = DataGrid<any, any, any>;

export type DataGridEditorBindings = {
  /** The column's editor component (render it in your `.svelte` with `<column.component {...props} />`). */
  readonly component: unknown;
  readonly props: {
    readonly value: unknown;
    readonly initialValue: unknown;
    readonly row: unknown;
    readonly column: DataGridColumn<unknown, unknown, unknown>;
    readonly error: unknown;
    readonly a11y: DataGridEditorA11y;
    readonly setValue: (value: unknown) => void;
    readonly commit: () => Promise<unknown>;
    readonly commitToRange: () => Promise<unknown>;
    readonly cancel: () => unknown;
    readonly registerFocusTarget: (element: HTMLElement | null) => void;
  };
  /** `use:` action for the editor's focus target (portals and popovers register the same way). */
  readonly focusTarget: (node: HTMLElement) => { destroy(): void };
};

/**
 * The editor props for a cell, or `null` unless that cell is being edited. Editing completes explicitly:
 * neither unmounting the editor nor blur commits or cancels, so a remount keeps the Core session.
 * Read it inside a reaction that follows `dataGridEditing(grid)`.
 */
export function getDataGridEditorBindings(
  grid: AnyGrid,
  cell: DataGridCellAddress<unknown, unknown>,
): DataGridEditorBindings | null {
  const internal = getInternal(grid);
  const session = grid.getState().editing;

  if (!session || !cellAddressesEqual(session.cell, cell)) {
    return null;
  }

  const row = internal.rowsById.get(session.cell.rowId);
  const column = internal.columnsById.get(session.cell.columnId) as
    | DataGridColumn<unknown, unknown, unknown>
    | undefined;

  if (row === undefined || !column?.component) {
    return null;
  }

  const errorId = `data-grid-error-${String(session.id)}`;
  let unregister: (() => void) | null = null;
  const registerFocusTarget = (element: HTMLElement | null): void => {
    unregister?.();
    unregister = null;

    if (element) {
      unregister = internal.focus.registerCell(cell, element);
      queueMicrotask(() => {
        if (element.isConnected) {
          element.focus({ preventScroll: true });
        }
      });
    }
  };
  const finish = async (run: () => Promise<{ status: string }> | { status: string }) => {
    const result = await run();

    if (["committed", "unchanged", "cancelled"].includes(result.status)) {
      void internal.focus.requestFocus(cell, "restore");
    }

    return result;
  };

  return {
    component: column.component,
    props: {
      value: session.draftValue,
      initialValue: session.initialValue,
      row,
      column,
      error: session.error,
      a11y: {
        editorProps: {
          "aria-invalid": session.error?.phase === "validation",
          ...(session.status !== "editing" ? { "aria-busy": true } : {}),
          ...(session.error ? { "aria-describedby": errorId } : {}),
        },
        errorProps: session.error ? { id: errorId, role: "alert" } : null,
      },
      setValue: (value) => grid.updateDraft(session.id, value),
      commit: () => finish(() => grid.commitEdit(session.id)),
      commitToRange: () => finish(() => grid.commitEditToRange(session.id)),
      cancel: () => finish(() => grid.cancelEdit(session.id)),
      registerFocusTarget,
    },
    focusTarget(node) {
      registerFocusTarget(node);

      return {
        destroy() {
          registerFocusTarget(null);
        },
      };
    },
  };
}
