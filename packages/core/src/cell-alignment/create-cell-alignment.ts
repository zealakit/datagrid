import { createCellAddress, type CellAddress } from "../foundation/identity.js";
import type { CellAlignment, CellAlignmentApi, CellAlignmentEntry } from "./types.js";
import { areCellAlignmentsEqual, normalizeCellAlignment } from "./validate.js";

export type CellAlignmentStore<TRowId, TColumnId> = CellAlignmentApi<TRowId, TColumnId> & {
  readonly prune: (
    retainedRowIds: { readonly has: (id: TRowId) => boolean },
    retainedColumnIds: { readonly has: (id: TColumnId) => boolean },
  ) => void;
  readonly getAllEntries: () => readonly CellAlignmentEntry<TRowId, TColumnId>[];
  readonly isEmpty: () => boolean;
  readonly dispose: () => void;
};

export function createCellAlignmentStore<TRowId, TColumnId>(
  onCellsChanged: (cells: readonly CellAddress<TRowId, TColumnId>[]) => void,
): CellAlignmentStore<TRowId, TColumnId> {
  const byRow = new Map<TRowId, Map<TColumnId, CellAlignment>>();

  function getCellAlignment(cell: CellAddress<TRowId, TColumnId>): CellAlignment | undefined {
    return byRow.get(cell.rowId)?.get(cell.columnId);
  }

  function applySingle(
    cell: CellAddress<TRowId, TColumnId>,
    alignment: CellAlignment | undefined,
  ): boolean {
    const normalized = normalizeCellAlignment(alignment);
    const rowMap = byRow.get(cell.rowId);
    const prev = rowMap?.get(cell.columnId);
    if (areCellAlignmentsEqual(prev, normalized)) {
      return false;
    }

    if (normalized === undefined) {
      if (rowMap) {
        rowMap.delete(cell.columnId);
        if (rowMap.size === 0) {
          byRow.delete(cell.rowId);
        }
      }
      return true;
    }

    let targetMap = rowMap;
    if (!targetMap) {
      targetMap = new Map<TColumnId, CellAlignment>();
      byRow.set(cell.rowId, targetMap);
    }
    targetMap.set(cell.columnId, normalized);
    return true;
  }

  function setCellAlignment(
    cell: CellAddress<TRowId, TColumnId>,
    alignment: CellAlignment | undefined,
  ): void {
    if (applySingle(cell, alignment)) {
      onCellsChanged([cell]);
    }
  }

  function setCellsAlignment(entries: readonly CellAlignmentEntry<TRowId, TColumnId>[]): void {
    if (entries.length === 0) {
      return;
    }
    const changed: CellAddress<TRowId, TColumnId>[] = [];
    for (const entry of entries) {
      if (applySingle(entry.cell, entry.alignment)) {
        changed.push(entry.cell);
      }
    }
    if (changed.length > 0) {
      onCellsChanged(changed);
    }
  }

  function clearCellAlignment(cell: CellAddress<TRowId, TColumnId>): void {
    setCellAlignment(cell, undefined);
  }

  function clearAllCellAlignments(): void {
    if (byRow.size === 0) {
      return;
    }
    const changed: CellAddress<TRowId, TColumnId>[] = [];
    for (const [rowId, rowMap] of byRow) {
      for (const columnId of rowMap.keys()) {
        changed.push(createCellAddress(rowId, columnId));
      }
    }
    byRow.clear();
    if (changed.length > 0) {
      onCellsChanged(changed);
    }
  }

  function prune(
    retainedRowIds: { readonly has: (id: TRowId) => boolean },
    retainedColumnIds: { readonly has: (id: TColumnId) => boolean },
  ): void {
    if (byRow.size === 0) {
      return;
    }
    for (const [rowId, rowMap] of byRow) {
      if (!retainedRowIds.has(rowId)) {
        byRow.delete(rowId);
        continue;
      }
      for (const columnId of rowMap.keys()) {
        if (!retainedColumnIds.has(columnId)) {
          rowMap.delete(columnId);
        }
      }
      if (rowMap.size === 0) {
        byRow.delete(rowId);
      }
    }
  }

  function getAllEntries(): readonly CellAlignmentEntry<TRowId, TColumnId>[] {
    const out: CellAlignmentEntry<TRowId, TColumnId>[] = [];
    for (const [rowId, rowMap] of byRow) {
      for (const [columnId, alignment] of rowMap) {
        out.push({
          cell: createCellAddress(rowId, columnId),
          alignment,
        });
      }
    }
    return out;
  }

  function dispose(): void {
    byRow.clear();
  }

  return {
    getCellAlignment,
    setCellAlignment,
    setCellsAlignment,
    clearCellAlignment,
    clearAllCellAlignments,
    prune,
    getAllEntries,
    isEmpty: () => byRow.size === 0,
    dispose,
  };
}
