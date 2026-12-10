import type { GridColumn as CoreGridColumn } from "@zealakit/datagrid/view";
import type { GridState as CoreGridState } from "@zealakit/datagrid/store";
import type {
  CellChange as CoreCellChange,
  EditContext as CoreEditContext,
} from "@zealakit/datagrid/editing";
import type {
  DataGridCellChange,
  DataGridColumn,
  DataGridEditContext,
  DataGridState,
} from "../types/index.js";

export function toPublicState<TRow, TRowId, TColumnId>(
  state: CoreGridState<TRow, TRowId, TColumnId>,
): DataGridState<TRowId, TColumnId> {
  return Object.freeze({
    activeCell: state.activeCell,
    selectedCell: state.selectedCell,
    range: state.range,
    editing: state.editing,
    version: state.version,
  });
}

export function createColumnMappers<TRow, TRowId, TColumnId>(
  columnsById: Map<TColumnId, DataGridColumn<TRow, TRowId, TColumnId>>,
  coreColumnsById: Map<TColumnId, CoreGridColumn<TRow, TColumnId>>,
) {
  function toCoreColumns(
    source: readonly DataGridColumn<TRow, TRowId, TColumnId>[],
  ): readonly CoreGridColumn<TRow, TColumnId>[] {
    return source.map((column) => {
      const existingDefinition = columnsById.get(column.id);
      const existingCoreColumn = coreColumnsById.get(column.id);

      if (existingDefinition === column && existingCoreColumn) {
        return existingCoreColumn;
      }

      return Object.freeze({
        id: column.id,
        getValue: column.getValue,
        ...(column.minWidth !== undefined ? { minWidth: column.minWidth } : {}),
        ...(column.maxWidth !== undefined ? { maxWidth: column.maxWidth } : {}),
        ...(column.clipboardCodec !== undefined ? { clipboardCodec: column.clipboardCodec } : {}),
        ...(column.sort !== undefined ? { sort: column.sort } : {}),
        ...(column.filter !== undefined ? { filter: column.filter } : {}),
        ...(column.hideable !== undefined ? { hideable: column.hideable } : {}),
        ...(column.reorderable !== undefined ? { reorderable: column.reorderable } : {}),
        ...(column.flex !== undefined ? { flex: column.flex } : {}),
        ...(column.aggregate !== undefined ? { aggregate: column.aggregate as never } : {}),
        ...(column.group !== undefined ? { group: column.group } : {}),
        ...(column.align !== undefined ? { align: column.align } : {}),
        ...(column.verticalAlign !== undefined ? { verticalAlign: column.verticalAlign } : {}),
      });
    });
  }

  function toCellChange(
    change: CoreCellChange<TRow, TRowId, TColumnId>,
  ): DataGridCellChange<TRow, TRowId, TColumnId> {
    const column = columnsById.get(change.column.id);

    if (!column) {
      throw new Error(`Column definition is missing for '${String(change.column.id)}'.`);
    }

    return Object.freeze({ ...change, column });
  }

  function toEditContext(
    context: CoreEditContext<TRow, TRowId, TColumnId>,
  ): DataGridEditContext<TRow, TRowId, TColumnId> {
    const column = columnsById.get(context.column.id);

    if (!column) {
      throw new Error(`Column definition is missing for '${String(context.column.id)}'.`);
    }

    return Object.freeze({ ...context, column, signal: context.signal as AbortSignal });
  }

  return { toCoreColumns, toCellChange, toEditContext };
}
