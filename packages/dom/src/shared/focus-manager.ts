import { warnOnce } from "../diagnostics/diagnostics.js";
import { cellAddressesEqual } from "@zealakit/datagrid/foundation";
import type {
  DataGridCellAddress,
  DataGridFocusReason,
  DataGridScrollToCell,
} from "../types/index.js";

const DEFAULT_FOCUS_TIMEOUT_MS = 1000;

export type FocusManagerOptions<TRowId, TColumnId> = {
  readonly isCurrentCell: (cell: DataGridCellAddress<TRowId, TColumnId>) => boolean;
  readonly scrollToCell?: DataGridScrollToCell<TRowId, TColumnId>;
  readonly focusTimeoutMs?: number;
  readonly preventScroll?: boolean;
  readonly allowPassiveFocusFallback?: boolean;
};

/**
 * Tracks mounted cell elements by stable row/column identity and coordinates
 * focus requests that may arrive before the target cell is mounted.
 */
export type FocusManager<TRowId, TColumnId> = {
  registerCell(cell: DataGridCellAddress<TRowId, TColumnId>, element: HTMLElement): () => void;
  registerContainer(element: HTMLElement): () => void;
  getCellForElement(element: HTMLElement): DataGridCellAddress<TRowId, TColumnId> | null;
  focusFallback(): void;
  /**
   * Replaces the scroll handler (used by the built-in virtualizer). Returns a cleanup that
   * restores the handler that was active before, unless a newer one replaced it.
   */
  setScrollToCell(handler: DataGridScrollToCell<TRowId, TColumnId> | null): () => void;
  requestFocus(
    cell: DataGridCellAddress<TRowId, TColumnId>,
    reason: DataGridFocusReason,
  ): Promise<boolean>;
  clear(): void;
};

type PendingFocusRequest<TRowId, TColumnId> = {
  readonly id: number;
  readonly cell: DataGridCellAddress<TRowId, TColumnId>;
  readonly resolve: (focused: boolean) => void;
  readonly timer: ReturnType<typeof setTimeout>;
};

function resolveTimeout(focusTimeoutMs: number | undefined): number {
  return typeof focusTimeoutMs === "number" &&
    Number.isFinite(focusTimeoutMs) &&
    focusTimeoutMs >= 0
    ? focusTimeoutMs
    : DEFAULT_FOCUS_TIMEOUT_MS;
}

export function createFocusManager<TRowId, TColumnId>(
  options: FocusManagerOptions<TRowId, TColumnId>,
): FocusManager<TRowId, TColumnId> {
  const cells = new Map<TRowId, Map<TColumnId, Set<HTMLElement>>>();
  const elementToCell = new WeakMap<HTMLElement, DataGridCellAddress<TRowId, TColumnId>>();
  const timeoutMs = resolveTimeout(options.focusTimeoutMs);
  let container: HTMLElement | null = null;
  let nextRequestId = 0;
  let pending: PendingFocusRequest<TRowId, TColumnId> | null = null;
  let disposed = false;
  let scrollHandler: DataGridScrollToCell<TRowId, TColumnId> | null = options.scrollToCell ?? null;

  function removeCellBucket(
    cell: DataGridCellAddress<TRowId, TColumnId>,
    elements: Set<HTMLElement>,
  ): void {
    if (elements.size > 0) {
      return;
    }

    const rowCells = cells.get(cell.rowId);

    if (!rowCells) {
      return;
    }

    rowCells.delete(cell.columnId);

    if (rowCells.size === 0) {
      cells.delete(cell.rowId);
    }
  }

  function findElement(cell: DataGridCellAddress<TRowId, TColumnId>): HTMLElement | null {
    const elements = cells.get(cell.rowId)?.get(cell.columnId);

    if (!elements) {
      return null;
    }

    let result: HTMLElement | null = null;

    for (const element of elements) {
      if (element.isConnected) {
        result = element;
      } else {
        elements.delete(element);
      }
    }

    removeCellBucket(cell, elements);

    return result;
  }

  function focusElement(element: HTMLElement, reason?: DataGridFocusReason): boolean {
    if (!element.isConnected) {
      return false;
    }

    const activeElement = document.activeElement;

    // Keep focus on an already-focused descendant (typically the active cell
    // editor) for navigation/scroll requests. Restore after commit/cancel must
    // reclaim the cell even while the editor input is still mounted.
    if (
      reason !== "restore" &&
      activeElement instanceof Node &&
      activeElement !== element &&
      element.contains(activeElement)
    ) {
      return true;
    }

    element.focus(options.preventScroll ? { preventScroll: true } : undefined);

    return document.activeElement === element;
  }

  function focusFallback(): void {
    if (options.allowPassiveFocusFallback === false) {
      return;
    }
    const activeElement = document.activeElement;

    if (
      !disposed &&
      container?.isConnected &&
      (activeElement === null ||
        activeElement === document.body ||
        activeElement === document.documentElement)
    ) {
      container.focus(options.preventScroll ? { preventScroll: true } : undefined);
    }
  }

  function scheduleFocusFallback(): void {
    queueMicrotask(() => {
      focusFallback();
    });
  }

  function settlePending(id: number, focused: boolean): void {
    if (!pending || pending.id !== id) {
      return;
    }

    const request = pending;
    pending = null;
    clearTimeout(request.timer);
    request.resolve(focused);
  }

  function cancelPending(): void {
    if (!pending) {
      return;
    }

    const request = pending;
    pending = null;
    clearTimeout(request.timer);
    request.resolve(false);
  }

  function maybeFulfillPending(
    cell: DataGridCellAddress<TRowId, TColumnId>,
    element: HTMLElement,
  ): void {
    if (!pending || !cellAddressesEqual(pending.cell, cell)) {
      return;
    }

    if (!options.isCurrentCell(cell)) {
      settlePending(pending.id, false);
      return;
    }

    const target = element.isConnected ? element : findElement(cell);

    if (!target) {
      return;
    }

    settlePending(pending.id, focusElement(target));
  }

  return {
    registerCell(cell, element) {
      if (disposed) {
        return () => {};
      }

      let rowCells = cells.get(cell.rowId);

      if (!rowCells) {
        rowCells = new Map();
        cells.set(cell.rowId, rowCells);
      }

      let elements = rowCells.get(cell.columnId);

      if (!elements) {
        elements = new Set();
        rowCells.set(cell.columnId, elements);
      }

      elements.add(element);
      elementToCell.set(element, cell);
      maybeFulfillPending(cell, element);

      let registered = true;

      return () => {
        if (!registered) {
          return;
        }

        registered = false;

        const wasFocused = document.activeElement === element;
        const currentRowCells = cells.get(cell.rowId);
        const currentElements = currentRowCells?.get(cell.columnId);

        if (!currentElements) {
          return;
        }

        currentElements.delete(element);

        const registeredCell = elementToCell.get(element);

        if (registeredCell && cellAddressesEqual(registeredCell, cell)) {
          elementToCell.delete(element);
        }

        removeCellBucket(cell, currentElements);

        if (!wasFocused || disposed) {
          return;
        }

        const replacement = findElement(cell);

        if (replacement) {
          focusElement(replacement);
        } else {
          scheduleFocusFallback();
        }
      };
    },
    requestFocus(cell, reason) {
      if (disposed) {
        return Promise.resolve(false);
      }

      const id = ++nextRequestId;
      cancelPending();

      if (!options.isCurrentCell(cell)) {
        return Promise.resolve(false);
      }

      const mounted = findElement(cell);

      if (mounted) {
        return Promise.resolve(focusElement(mounted, reason));
      }

      return new Promise<boolean>((resolve) => {
        const timer = setTimeout(() => {
          if (!scrollHandler) {
            warnOnce(
              "scroll-to-cell-missing",
              "Focus targeted a cell that is not mounted and no scrollToCell option is configured. " +
                "With virtualization, pass scrollToCell to createDataGrid so off-screen cells can mount.",
            );
          }

          settlePending(id, false);
        }, timeoutMs);

        pending = {
          id,
          cell,
          resolve,
          timer,
        };

        const scrollToCell = scrollHandler;

        if (!scrollToCell) {
          return;
        }

        try {
          const result = scrollToCell({ cell, reason });

          if (result !== undefined) {
            void result.catch(() => {
              settlePending(id, false);
            });
          }
        } catch {
          settlePending(id, false);
        }
      });
    },
    getCellForElement(element) {
      return elementToCell.get(element) ?? null;
    },
    registerContainer(element) {
      if (disposed) {
        return () => {};
      }

      container = element;
      let registered = true;

      return () => {
        if (!registered) {
          return;
        }

        registered = false;

        if (container === element) {
          container = null;
        }
      };
    },
    focusFallback,
    setScrollToCell(handler) {
      const previous = scrollHandler;

      scrollHandler = handler;

      return () => {
        if (scrollHandler === handler) {
          scrollHandler = previous;
        }
      };
    },
    clear() {
      disposed = true;
      cancelPending();
      cells.clear();
      container = null;
    },
  };
}
