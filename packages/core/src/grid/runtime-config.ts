import type { CellAddress } from "../foundation/index.js";
import { createCellAddress } from "../foundation/index.js";
import { resolveCapabilities } from "../view/index.js";
import type {
  CellEditabilityResolver,
  GridCapabilities,
  ResolvedGridCapabilities,
} from "../view/index.js";
import type { StoreKernel } from "../store/index.js";
import { GridError } from "../foundation/index.js";

const NOTIFYING_ERROR = "Capabilities cannot change during store notification.";

export type RuntimeConfigResult = { readonly status: "updated" | "unchanged" };

function sameCapabilities(a: ResolvedGridCapabilities, b: ResolvedGridCapabilities): boolean {
  return (
    a.editable === b.editable &&
    a.selectable === b.selectable &&
    a.rangeSelectable === b.rangeSelectable &&
    a.clipboard.copy === b.clipboard.copy &&
    a.clipboard.cut === b.clipboard.cut &&
    a.clipboard.paste === b.clipboard.paste
  );
}

/**
 * Runtime capability and editability changes. The instance keeps its identity, selection, history
 * and sizing; only observed cells whose `editable` flag flipped are notified.
 */
export function createRuntimeConfig<TRow, TRowId, TColumnId>(
  k: StoreKernel<TRow, TRowId, TColumnId>,
) {
  const { ensureActive } = k;

  /** Applies `mutate`, then reconciles editing, range and notifications. */
  function apply(mutate: () => void): RuntimeConfigResult {
    ensureActive();

    if (k.isNotifying) {
      throw new GridError("DG0004", NOTIFYING_ERROR);
    }

    const observed: CellAddress<TRowId, TColumnId>[] = [];
    const before: boolean[] = [];

    for (const [rowId, columns] of k.cellSubscriptions) {
      for (const columnId of columns.keys()) {
        const cell = createCellAddress(rowId, columnId);

        observed.push(cell);
        before.push(k.canEditCell(cell));
      }
    }

    mutate();

    const changed = observed.filter((cell, index) => k.canEditCell(cell) !== before[index]);
    const editing = k.state.editing;
    const editingBlocked = editing !== null && !k.canEditCell(editing.cell);
    const collapseRange = k.state.range !== null && !k.capabilities.rangeSelectable;

    if (editingBlocked || collapseRange) {
      k.commitState(
        k.state.activeCell,
        k.state.selectedCell,
        editingBlocked ? null : editing,
        collapseRange ? null : k.state.range,
      );
    }

    // Always publish a new snapshot so broad subscribers (state listeners) re-read capabilities;
    // only observed cells whose editability flipped are notified individually.
    k.state = Object.freeze({ ...k.state, version: k.state.version + 1 });
    k.notify(changed, false);

    return { status: "updated" };
  }

  return {
    setCapabilities(next: GridCapabilities | undefined): RuntimeConfigResult {
      ensureActive();

      const resolved = resolveCapabilities(next);

      if (sameCapabilities(k.capabilities, resolved)) {
        return { status: "unchanged" };
      }

      return apply(() => {
        k.capabilities = resolved;
      });
    },
    setCellEditabilityResolver(
      resolver: CellEditabilityResolver<TRow, TRowId, TColumnId> | null,
    ): RuntimeConfigResult {
      ensureActive();

      const next = resolver ?? undefined;

      if (k.editabilityResolver === next) {
        return { status: "unchanged" };
      }

      return apply(() => {
        k.editabilityResolver = next;
      });
    },
  };
}
