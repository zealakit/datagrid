import type { CellAlignment } from "../cell-alignment/index.js";
import { createCellAddress } from "../foundation/index.js";
import type { CellChange } from "../editing/index.js";
import type { CellAddress } from "../foundation/index.js";
import type { GridColumn, ResolvedCellRange } from "../view/index.js";
import { guardFormulaText, isGuardableValue, markFormulaGuarded } from "./formula-guard.js";
import type { FormulaGuardMode } from "./formula-guard.js";
import type { ClipboardCell, ClipboardData } from "./types.js";
import { createCellChange } from "../editing/index.js";
import type { StoreKernel } from "../store/index.js";

/** Reads the current clipboard range and builds copy payloads and cut changes from it. */
export function createClipboardCollector<TRow, TRowId, TColumnId>(
  k: StoreKernel<TRow, TRowId, TColumnId>,
  getCellAlignment?: (cell: CellAddress<TRowId, TColumnId>) => CellAlignment | undefined,
) {
  const { rowsById, columnsById, resolveRange } = k;

  function getClipboardRange(): ResolvedCellRange<TRowId, TColumnId> | null {
    if (k.state.range !== null) {
      return k.cachedRange;
    }

    const cell = k.state.selectedCell ?? k.state.activeCell;

    if (!cell) {
      return null;
    }

    return resolveRange({ anchor: cell, focus: cell });
  }

  type ClipboardFailure = {
    readonly status: "codec-failed";
    readonly cell: CellAddress<TRowId, TColumnId>;
    readonly error: unknown;
  };

  type ClipboardCollection =
    | { readonly status: "ok"; readonly data: ClipboardData }
    | ClipboardFailure;

  type ClipboardValueResult =
    | { readonly status: "ok"; readonly cell: ClipboardCell }
    | ClipboardFailure;

  function createClipboardValue(
    value: unknown,
    column: GridColumn<TRow, TColumnId>,
    cell: CellAddress<TRowId, TColumnId>,
    defaultGuard: FormulaGuardMode,
  ): ClipboardValueResult {
    if (value === null || value === undefined) {
      return { status: "ok", cell: Object.freeze({ kind: "empty" }) };
    }

    const serializer = column.clipboardCodec?.serialize;
    const guard = column.clipboardCodec?.formulaGuard ?? defaultGuard;
    let text: string | undefined;

    if (serializer) {
      try {
        const serialized = serializer(value);

        if (typeof serialized !== "string") {
          return {
            status: "codec-failed",
            cell,
            error: new TypeError("Clipboard serializer must return a string."),
          };
        }

        text = serialized;
      } catch (error) {
        return { status: "codec-failed", cell, error };
      }
    }

    // The guard rewrites the external text only; `value` stays typed for internal paste.
    if (guard !== "off" && isGuardableValue(value)) {
      const base = text ?? (typeof value === "string" ? value : String(value));
      const guarded = guardFormulaText(base, guard);

      if (guarded !== base) {
        text = guarded;
      }
    }

    const override = getCellAlignment?.(cell);
    const align = override?.align ?? column.align;
    const verticalAlign = override?.verticalAlign ?? column.verticalAlign;

    const resultCell: ClipboardCell = Object.freeze({
      kind: "value",
      value,
      ...(text === undefined ? {} : { text }),
      ...(align === undefined ? {} : { align }),
      ...(verticalAlign === undefined ? {} : { verticalAlign }),
    });
    if (guard !== "off" && isGuardableValue(value)) {
      markFormulaGuarded(resultCell);
    }

    return {
      status: "ok",
      cell: resultCell,
    };
  }

  function collectClipboardData(
    range: ResolvedCellRange<TRowId, TColumnId>,
    guard: FormulaGuardMode = "prefix-quote",
  ): ClipboardCollection | null {
    const rowStart = k.rowOrderIndex.get(range.rowStart);
    const rowEnd = k.rowOrderIndex.get(range.rowEnd);
    const columnStart = k.columnOrderIndex.get(range.columnStart);
    const columnEnd = k.columnOrderIndex.get(range.columnEnd);

    if (
      rowStart === undefined ||
      rowEnd === undefined ||
      columnStart === undefined ||
      columnEnd === undefined
    ) {
      return null;
    }

    const clipboardRows: (readonly ClipboardCell[])[] = [];

    for (let rowIndex = rowStart; rowIndex <= rowEnd; rowIndex += 1) {
      const rowId = k.navigationOrder.rowIds[rowIndex];

      if (rowId === undefined) {
        return null;
      }

      const row = rowsById.get(rowId);

      if (row === undefined) {
        return null;
      }

      const clipboardRow: ClipboardCell[] = [];

      for (let columnIndex = columnStart; columnIndex <= columnEnd; columnIndex += 1) {
        const columnId = k.navigationOrder.columnIds[columnIndex];

        if (columnId === undefined) {
          return null;
        }

        const column = columnsById.get(columnId);

        if (!column) {
          return null;
        }

        const cell = createCellAddress(rowId, columnId);
        const clipboardValue = createClipboardValue(column.getValue(row), column, cell, guard);

        if (clipboardValue.status !== "ok") {
          return clipboardValue;
        }

        clipboardRow.push(clipboardValue.cell);
      }

      clipboardRows.push(Object.freeze(clipboardRow));
    }

    return {
      status: "ok",
      data: Object.freeze({
        rows: Object.freeze(clipboardRows),
      }),
    };
  }

  function collectCutChanges(
    range: ResolvedCellRange<TRowId, TColumnId>,
  ): CellChange<TRow, TRowId, TColumnId>[] {
    const rowStart = k.rowOrderIndex.get(range.rowStart);
    const rowEnd = k.rowOrderIndex.get(range.rowEnd);
    const columnStart = k.columnOrderIndex.get(range.columnStart);
    const columnEnd = k.columnOrderIndex.get(range.columnEnd);

    if (
      rowStart === undefined ||
      rowEnd === undefined ||
      columnStart === undefined ||
      columnEnd === undefined
    ) {
      return [];
    }

    const changes: CellChange<TRow, TRowId, TColumnId>[] = [];

    for (let rowIndex = rowStart; rowIndex <= rowEnd; rowIndex += 1) {
      const rowId = k.navigationOrder.rowIds[rowIndex];

      if (rowId === undefined) {
        continue;
      }

      const row = rowsById.get(rowId);

      if (row === undefined) {
        continue;
      }

      for (let columnIndex = columnStart; columnIndex <= columnEnd; columnIndex += 1) {
        const columnId = k.navigationOrder.columnIds[columnIndex];

        if (columnId === undefined) {
          continue;
        }

        const column = columnsById.get(columnId);

        if (!column) {
          continue;
        }

        const previousValue = column.getValue(row);

        if (previousValue === null || previousValue === undefined) {
          continue;
        }

        changes.push(
          createCellChange<TRow, TRowId, TColumnId>(
            createCellAddress(rowId, columnId),
            row,
            column,
            previousValue,
            null,
          ),
        );
      }
    }

    return changes;
  }

  return { getClipboardRange, collectClipboardData, collectCutChanges };
}
