import { subscribeKeyed, subscribeSet } from "../foundation/index.js";
import type { StoreKernel } from "../store/index.js";
import { createSizingContext } from "./context.js";
import { createDimensions } from "./dimensions.js";
import { createResizeSession } from "./resize-session.js";
import type { GridSizingOptions } from "./types.js";
import { createSizingViewUpdate } from "./view-update.js";
import { GridError } from "../foundation/index.js";

/**
 * Core-owned row/column sizing: constraints, user sizes, resize sessions, and listeners.
 * All sizing state is private to this domain; `updateView` talks to it through `planViewUpdate`.
 */
export function createSizing<TRow, TRowId, TColumnId>(
  k: StoreKernel<TRow, TRowId, TColumnId>,
  sizingOptions: GridSizingOptions<TRow, TRowId, TColumnId> | undefined,
  getRowId: (row: TRow, index: number) => TRowId,
) {
  const { ensureActive } = k;
  const z = createSizingContext(k, sizingOptions, getRowId);
  const { sizingListeners, columnSizeListeners, rowSizeListeners } = z;
  const resize = createResizeSession(k, z);
  const dimensions = createDimensions(k, z);
  const planViewUpdate = createSizingViewUpdate(z);

  function dispose(): void {
    sizingListeners.clear();
    columnSizeListeners.clear();
    rowSizeListeners.clear();
    z.resizeSession = null;
  }

  return {
    commands: {
      ...resize,
      ...dimensions,
      subscribeSizing(listener: () => void) {
        ensureActive();
        return subscribeSet(sizingListeners, listener);
      },
      subscribeColumnSize(columnId: TColumnId, listener: () => void) {
        ensureActive();

        if (!z.columnConstraints.has(columnId)) {
          throw new GridError("DG0007", "Unknown column for sizing.", { details: { columnId } });
        }

        return subscribeKeyed(columnSizeListeners, columnId, listener);
      },
      subscribeRowSize(rowId: TRowId, listener: () => void) {
        ensureActive();

        if (!z.rowConstraints.has(rowId)) {
          throw new GridError("DG0007", "Unknown row for sizing.", { details: { rowId } });
        }

        return subscribeKeyed(rowSizeListeners, rowId, listener);
      },
    },
    planViewUpdate,
    dispose,
  };
}
