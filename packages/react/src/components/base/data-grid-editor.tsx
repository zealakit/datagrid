import { useCallback, useEffect, useId, useRef } from "react";
import { createLayer } from "@zealakit/ui-engine";
import { EditorLayerContext, layeredGrids } from "../../editing/editor-layer.js";
import { useIsomorphicLayoutEffect } from "../../shared/use-isomorphic-layout-effect.js";
import type { ComponentType, ReactElement } from "react";
import { cellAddressesEqual } from "@zealakit/datagrid-core/foundation";
import { useDataGridCell, useDataGridEditing, useDataGridView } from "../../state/hooks.js";
import { getInternal } from "../../shared/internal.js";
import type {
  DataGridColumn,
  DataGridEditorA11y,
  DataGridEditorProps,
  DataGridEditorSlotProps,
} from "../../types/index.js";

/**
 * Mounts the column editor only for the currently edited cell. Render this
 * inside each cell (or in an application-controlled overlay); non-editing cells
 * render nothing.
 */
export function DataGridEditor<TRow, TRowId, TColumnId>(
  props: DataGridEditorSlotProps<TRow, TRowId, TColumnId>,
): ReactElement | null {
  const { editing } = useDataGridCell(props.grid, props.cell);

  if (!editing) {
    return null;
  }

  return <ActiveDataGridEditor {...props} />;
}

function ActiveDataGridEditor<TRow, TRowId, TColumnId>(
  props: DataGridEditorSlotProps<TRow, TRowId, TColumnId>,
): ReactElement | null {
  const { grid, cell } = props;
  const internal = getInternal(grid);
  // Keep the row/column references current when the host replaces the view
  // while an editor is mounted.
  useDataGridView(grid);
  const session = useDataGridEditing(grid);
  const sessionId = session?.id ?? null;
  const sessionCell = session?.cell ?? null;
  const errorId = useId();
  const focusTargetRef = useRef<HTMLElement | null>(null);

  const registerFocusTarget = useCallback(
    (element: HTMLElement | null) => {
      focusTargetRef.current = element;

      if (!element || !sessionId) {
        return;
      }

      const current = internal.store.getState().editing;

      if (current?.id === sessionId) {
        element.focus();
      }
    },
    [internal, sessionId],
  );

  useIsomorphicLayoutEffect(
    () => () => {
      const target = focusTargetRef.current;

      // The fallback only acts if focus has fallen to the body by the time the microtask
      // runs, so Strict Mode and virtualized remounts (which refocus the editor synchronously
      // via registerFocusTarget) keep their focus while a real unmount lands on the container.
      if (target?.isConnected && document.activeElement === target) {
        queueMicrotask(() => {
          internal.focus.focusFallback();
        });
      }
    },
    [internal, sessionId],
  );

  const setValue = useCallback(
    (value: unknown) => {
      if (sessionId) {
        grid.updateDraft(sessionId, value);
      }
    },
    [grid, sessionId],
  );

  const commit = useCallback(async () => {
    if (!sessionId || !sessionCell) {
      return undefined;
    }

    const result = await grid.commitEdit(sessionId);

    if (result.status === "committed" || result.status === "unchanged") {
      void internal.focus.requestFocus(sessionCell, "restore");
    }

    return result;
  }, [grid, internal, sessionId, sessionCell]);

  const commitToRange = useCallback(async () => {
    if (!sessionId || !sessionCell) {
      return undefined;
    }

    const result = await grid.commitEditToRange(sessionId);

    if (result.status === "committed" || result.status === "unchanged") {
      void internal.focus.requestFocus(sessionCell, "restore");
    }

    return result;
  }, [grid, internal, sessionId, sessionCell]);

  const cancel = useCallback(() => {
    if (!sessionId || !sessionCell) {
      return undefined;
    }

    const result = grid.cancelEdit(sessionId);

    if (result.status === "cancelled") {
      void internal.focus.requestFocus(sessionCell, "restore");
    }

    return result;
  }, [grid, internal, sessionId, sessionCell]);

  const cancelRef = useRef(cancel);
  cancelRef.current = cancel;
  const editingHere = session !== null && cellAddressesEqual(session.cell, cell);

  // E13: a cell being edited is a layer, although it does not float. Outside presses stay with
  // `useDataGridEditInteraction`, which decides commit or cancel and can hold the focus.
  useEffect(() => {
    if (!sessionId || !editingHere) {
      return;
    }

    const layer = createLayer({
      element: () => {
        const target = focusTargetRef.current;
        return target?.closest<HTMLElement>("[data-data-grid-cell]") ?? target;
      },
      dismiss: { escapeKey: true, outsidePress: false },
      onDismiss: () => {
        cancelRef.current();
      },
    });

    layeredGrids.add(grid);

    return () => {
      layeredGrids.delete(grid);
      layer.release();
    };
  }, [editingHere, grid, sessionId]);

  if (!session || !editingHere) {
    return null;
  }

  if (
    !internal.rowsById.has(session.cell.rowId) ||
    !internal.columnsById.has(session.cell.columnId)
  ) {
    return null;
  }

  const row = internal.rowsById.get(session.cell.rowId) as TRow;
  const column = internal.columnsById.get(session.cell.columnId) as DataGridColumn<
    TRow,
    TRowId,
    TColumnId
  >;
  // The shared type is framework-neutral; React renders function and class components alike.
  const Editor = column.component as ComponentType<DataGridEditorProps<TRow, TRowId, TColumnId>>;

  if (!Editor) {
    return null;
  }

  const a11y: DataGridEditorA11y = {
    editorProps: {
      "aria-invalid": session.error?.phase === "validation",
      ...(session.status !== "editing" ? { "aria-busy": true } : {}),
      ...(session.error ? { "aria-describedby": errorId } : {}),
    },
    errorProps: session.error ? { id: errorId, role: "alert" } : null,
  };

  return (
    <EditorLayerContext.Provider value={true}>
      <Editor
        value={session.draftValue}
        initialValue={session.initialValue}
        session={session}
        row={row}
        column={column}
        error={session.error}
        a11y={a11y}
        setValue={setValue}
        commit={commit}
        commitToRange={commitToRange}
        cancel={cancel}
        registerFocusTarget={registerFocusTarget}
      />
    </EditorLayerContext.Provider>
  );
}
