import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent } from "react";
import { cellAddressesEqual } from "@zealakit/datagrid-core/foundation";
import { mergeActions } from "./context-menu-actions.js";
import { getInternal } from "../shared/internal.js";
import type {
  DataGrid,
  DataGridContextMenuAction,
  DataGridContextMenuActionContext,
  DataGridContextMenuActionResult,
  DataGridContextMenuCloseOptions,
  DataGridContextMenuOptions,
  DataGridContextMenuProps,
  DataGridContextMenuResult,
  DataGridContextMenuState,
} from "../types/index.js";

const INTERACTIVE_SELECTOR = [
  "input",
  "textarea",
  "select",
  "button",
  "a",
  '[contenteditable="true"]',
  '[role="textbox"]',
  '[role="button"]',
  "[data-context-menu-ignore]",
  '[role="separator"]',
].join(",");

/** A stable fallback so the actions memo is not rebuilt every render. */
const NO_ACTIONS: readonly never[] = Object.freeze([]);

export function useDataGridContextMenu<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  options: DataGridContextMenuOptions<TRow, TRowId, TColumnId> = {},
): DataGridContextMenuResult<TRow, TRowId, TColumnId> {
  const internal = getInternal(grid);
  const [state, setState] = useState<DataGridContextMenuState<TRowId, TColumnId> | null>(null);
  const stateRef = useRef<DataGridContextMenuState<TRowId, TColumnId> | null>(null);
  const optionsRef = useRef(options);
  const mountedRef = useRef(true);
  const executingRef = useRef(false);
  const customActions = options.actions ?? NO_ACTIONS;
  const labels = options.labels;
  const actions = useMemo(
    () => (state ? mergeActions(grid, state, customActions, labels) : []),
    [customActions, grid, labels, state],
  );
  const actionsRef = useRef(actions);
  actionsRef.current = actions;
  optionsRef.current = options;

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      stateRef.current = null;
    };
  }, []);

  const close = useCallback(
    (closeOptions?: DataGridContextMenuCloseOptions) => {
      const current = stateRef.current;

      if (!current) {
        return;
      }

      stateRef.current = null;
      setState(null);
      optionsRef.current.onClose?.(current);

      if (closeOptions?.restoreFocus !== false) {
        const activeCell = grid.getState().activeCell;

        void internal.focus.requestFocus(activeCell ?? current.cell, "restore");
      }
    },
    [grid, internal],
  );

  const execute = useCallback(
    async (actionId: string): Promise<DataGridContextMenuActionResult> => {
      const current = stateRef.current;

      if (!current) {
        return { status: "unavailable", actionId, reason: "closed" };
      }

      if (executingRef.current) {
        return { status: "unavailable", actionId, reason: "busy" };
      }

      const action = actionsRef.current.find((entry) => entry.id === actionId);

      if (!action) {
        return { status: "unavailable", actionId, reason: "unknown" };
      }

      if (action.disabled) {
        return { status: "unavailable", actionId, reason: "disabled" };
      }

      executingRef.current = true;
      close();

      let result: DataGridContextMenuActionResult;

      try {
        await action.onSelect({ grid, state: current, close });

        // Select All intentionally moves the active cell to the first cell. The
        // menu closed before the action ran, so move focus to the new active cell.
        if (actionId === "select-all") {
          const activeCell = grid.getState().activeCell;

          if (activeCell) {
            void internal.focus.requestFocus(activeCell, "restore");
          }
        }

        result = { status: "success", actionId };
      } catch (error) {
        result = { status: "failed", actionId, error };
      } finally {
        executingRef.current = false;
      }

      if (mountedRef.current) {
        optionsRef.current.onResult?.(result);
      }

      return result;
    },
    [close, grid, internal],
  );

  const onContextMenu = useCallback(
    (event: ReactMouseEvent<HTMLElement>) => {
      if (optionsRef.current.enabled === false || event.defaultPrevented) {
        return;
      }

      if (internal.store.getState().editing !== null) {
        return;
      }

      const target = event.target;

      if (!(target instanceof Element) || target.closest(INTERACTIVE_SELECTOR)) {
        return;
      }

      const cellElement = target.closest<HTMLElement>("[data-data-grid-cell]");

      if (!cellElement) {
        return;
      }

      const cell = internal.focus.getCellForElement(cellElement);

      if (!cell) {
        return;
      }

      const selected = optionsRef.current.shouldOpen?.({
        event,
        cell,
      });

      if (selected === false) {
        return;
      }

      const current = grid.getState();
      const capabilities = grid.getCapabilities();
      const insideRange = grid.isCellInRange(cell);
      const isActive = current.activeCell ? cellAddressesEqual(current.activeCell, cell) : false;
      const isSelected = current.selectedCell
        ? cellAddressesEqual(current.selectedCell, cell)
        : false;

      if (!insideRange && !isActive && !isSelected) {
        if (!capabilities.selectable) {
          return;
        }

        grid.selectCell(cell);
      }

      event.preventDefault();

      if (stateRef.current) {
        close({ restoreFocus: false });
      }

      const next: DataGridContextMenuState<TRowId, TColumnId> = {
        cell,
        clientX: event.clientX,
        clientY: event.clientY,
      };

      stateRef.current = next;
      setState(next);
      optionsRef.current.onOpen?.(next);
    },
    [close, grid, internal],
  );

  useEffect(() => {
    if (options.enabled === false) {
      close({ restoreFocus: false });
    }
  }, [close, options.enabled]);

  useEffect(
    () =>
      internal.subscribeDispose(() => {
        const current = stateRef.current;

        stateRef.current = null;
        setState(null);

        if (current) {
          optionsRef.current.onClose?.(current);
        }
      }),
    [internal],
  );

  useEffect(
    () =>
      grid.subscribeView(() => {
        const current = stateRef.current;

        if (!current) {
          return;
        }

        const view = grid.getView();

        if (
          !view.rowIds.includes(current.cell.rowId) ||
          !view.columnIds.includes(current.cell.columnId)
        ) {
          close({ restoreFocus: false });
        }
      }),
    [close, grid],
  );

  const onKeyDown = useCallback((event: ReactKeyboardEvent<HTMLElement>) => {
    if (
      optionsRef.current.enabled === false ||
      event.defaultPrevented ||
      (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10"))
    ) {
      return;
    }

    const active = document.activeElement;

    if (!(active instanceof HTMLElement) || !active.matches("[data-data-grid-cell]")) {
      return;
    }

    event.preventDefault();
    active.dispatchEvent(
      new MouseEvent("contextmenu", {
        bubbles: true,
        cancelable: true,
        clientX: 0,
        clientY: 0,
        button: 2,
      }),
    );
  }, []);

  const contextMenuProps = useMemo<DataGridContextMenuProps>(
    () => ({ onContextMenu, onKeyDown }),
    [onContextMenu, onKeyDown],
  );

  return useMemo(
    () => ({ state, actions, contextMenuProps, close, execute }),
    [actions, close, contextMenuProps, execute, state],
  );
}

export type {
  DataGridContextMenuAction,
  DataGridContextMenuActionResult,
  DataGridContextMenuActionContext,
  DataGridContextMenuCloseOptions,
  DataGridContextMenuOptions,
  DataGridContextMenuProps,
  DataGridContextMenuResult,
  DataGridContextMenuState,
};
