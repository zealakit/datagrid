import type { DataGridMessages } from "./messages/types.js";
import { createDataGrid } from "../../grid/create-data-grid.js";
import {
  columnLayout as columnLayoutModule,
  filtering,
  grouping as groupingModule,
  pagination,
  rows as rowsModule,
  sorting,
  tree as treeModule,
} from "../../row-model/modules.js";
import {
  humanizeColumnId,
  isSimpleColumnEditable,
  validateSimpleCellChange,
  validateSimpleEdit,
} from "./columns/columns.js";
import type { SimpleColumnModel } from "./columns/columns.js";
import type { ResolvedSimpleFeatures } from "./features.js";
import type { DataGridColumns, DataGridResolvedColumn } from "./types.js";
import type {
  DataGridCapabilities,
  DataGridModule,
  DataGrid as DataGridInstance,
  DataGridCellChange,
  DataGridColumn,
  DataGridEditContext,
} from "../../types/index.js";

export type SimpleCellChangeWriter<TRow, TRowId> = (
  change: DataGridCellChange<TRow, TRowId, string>,
) => void | Promise<void>;

export type SimpleCellsChangeWriter<TRow, TRowId> = (
  changes: readonly DataGridCellChange<TRow, TRowId, string>[],
) => void | Promise<void>;

export type PendingSimpleView<TRow, TRowId> = {
  readonly rows: readonly TRow[];
  readonly columns: DataGridColumns<TRow>;
  readonly model: SimpleColumnModel<TRow, TRowId>;
};

export type LatestSimpleView<TRow, TRowId> = PendingSimpleView<TRow, TRowId> & {
  readonly features: ResolvedSimpleFeatures;
};

export function toCellChange<TRow, TRowId>(
  context: DataGridEditContext<TRow, TRowId, string>,
): DataGridCellChange<TRow, TRowId, string> {
  return {
    cell: context.cell,
    row: context.row,
    column: context.column,
    previousValue: context.previousValue,
    value: context.value,
  };
}

export function createSimpleGrid<TRow, TRowId>(
  rows: readonly TRow[],
  model: SimpleColumnModel<TRow, TRowId>,
  modelRef: { current: SimpleColumnModel<TRow, TRowId> },
  features: ResolvedSimpleFeatures,
  getRowId: (row: TRow, index: number) => TRowId,
  cellWriterRef: { current: SimpleCellChangeWriter<TRow, TRowId> | undefined },
  cellsWriterRef: { current: SimpleCellsChangeWriter<TRow, TRowId> | undefined },
  messagesRef?: { current: DataGridMessages },
): DataGridInstance<TRow, TRowId, string> {
  const batchWriterAvailable = cellsWriterRef.current !== undefined;

  const modules: DataGridModule<TRow, TRowId, string, never, never>[] = [];

  if (features.sorting) {
    modules.push(
      sorting<TRow, TRowId, string>({
        ...(features.sorting.initial ? { initial: features.sorting.initial } : {}),
        ...(features.sorting.locale ? { locale: features.sorting.locale } : {}),
      }) as never,
    );
  }

  if (features.filtering) {
    modules.push(filtering<TRow, TRowId, string>() as never);
  }

  if (features.tree) {
    const tree = features.tree;

    modules.push(
      treeModule<TRow, TRowId, string>({
        getParentId: tree.getParentId as (row: TRow) => TRowId | null | undefined,
        ...(tree.defaultExpanded
          ? { defaultExpanded: tree.defaultExpanded as "all" | TRowId[] }
          : {}),
        ...(tree.filterMode ? { filterMode: tree.filterMode } : {}),
      }) as never,
    );
  }

  if (features.columns) {
    const layout = features.columns;

    modules.push(
      columnLayoutModule<TRow, TRowId, string>({
        ...(layout.initial ? { initial: layout.initial as never } : {}),
        ...(layout.groups ? { groups: layout.groups as never } : {}),
      }) as never,
    );
  }

  if (features.rows) {
    const rowFeatures = features.rows;

    modules.push(
      rowsModule<TRow, TRowId, string>({
        selection: {
          ...(rowFeatures.selection
            ? {
                mode: rowFeatures.selection.mode,
                onChange: rowFeatures.selection.onChange as never,
              }
            : {}),
          ...(rowFeatures.selection?.isRowSelectable
            ? { isRowSelectable: rowFeatures.selection.isRowSelectable as never }
            : {}),
        },
        ...(rowFeatures.detail
          ? {
              detail: {
                ...(rowFeatures.detail.canExpand
                  ? { canExpand: rowFeatures.detail.canExpand as never }
                  : {}),
                ...(rowFeatures.detail.initialExpanded
                  ? { initialExpanded: rowFeatures.detail.initialExpanded as never }
                  : {}),
              },
            }
          : {}),
        ...(rowFeatures.pinned ? { pinnedRows: rowFeatures.pinned as never } : {}),
        ...(rowFeatures.operations
          ? {
              ...(rowFeatures.operations.commitRowChanges
                ? { commitRowChanges: rowFeatures.operations.commitRowChanges as never }
                : {}),
              ...(rowFeatures.operations.createRow
                ? { createRow: rowFeatures.operations.createRow as never }
                : {}),
              ...(rowFeatures.operations.cloneRow
                ? { cloneRow: rowFeatures.operations.cloneRow as never }
                : {}),
              ...(rowFeatures.operations.allowReorderWhileSorted
                ? { allowReorderWhileSorted: true }
                : {}),
            }
          : {}),
      }) as never,
    );
  }

  if (features.grouping) {
    const group = features.grouping;

    modules.push(
      groupingModule<TRow, TRowId, string>({
        initial: group.columns,
        defaultExpanded: group.defaultExpanded,
        ...(group.footer !== undefined ? { footer: group.footer } : {}),
      }) as never,
    );
  }

  if (features.pagination) {
    const page = features.pagination;

    modules.push(
      pagination<TRow, TRowId, string>({
        initial: {
          ...(page.pageSize !== undefined ? { pageSize: page.pageSize } : {}),
          ...(page.pageIndex !== undefined ? { pageIndex: page.pageIndex } : {}),
        },
        manual: page.manual,
        ...(page.rowCount !== undefined ? { rowCount: page.rowCount } : {}),
      }) as never,
    );
  }

  return createDataGrid<TRow, TRowId, string>({
    rows,
    columns: model.coreColumns,
    getRowId,
    // Always installed: whether editing is allowed is a runtime capability, not a creation option.
    validateEdit: (context: DataGridEditContext<TRow, TRowId, string>) =>
      validateSimpleEdit(modelRef.current, context, messagesRef?.current),
    isCellEditable: ({
      row,
      columnId,
    }: {
      readonly row: TRow;
      readonly rowId: TRowId;
      readonly columnId: string;
    }) =>
      (cellWriterRef.current !== undefined || cellsWriterRef.current !== undefined) &&
      isSimpleColumnEditable(modelRef.current, columnId, row),
    commitEdit: (context: DataGridEditContext<TRow, TRowId, string>) => {
      const change = toCellChange(context);
      const single = cellWriterRef.current;

      if (single) {
        return single(change);
      }

      const batch = cellsWriterRef.current;

      if (batch) {
        return batch([change]);
      }

      throw new Error("Prebuilt DataGrid editing requires onCellChange or onCellsChange.");
    },
    ...(batchWriterAvailable
      ? {
          validateCellChange: (change: DataGridCellChange<TRow, TRowId, string>) =>
            validateSimpleCellChange(modelRef.current, change, messagesRef?.current),
          commitCellChanges: (changes: readonly DataGridCellChange<TRow, TRowId, string>[]) => {
            const batch = cellsWriterRef.current;

            if (!batch) {
              throw new Error("Prebuilt DataGrid batch writes require onCellsChange.");
            }

            return batch(changes);
          },
        }
      : {}),
    history: features.history ?? { enabled: false },
    sizing: {
      defaultColumnWidth: 160,
      defaultRowHeight: 36,
      minimumColumnWidth: 80,
      maximumColumnWidth: 600,
      minimumRowHeight: 28,
      maximumRowHeight: 160,
      columnWidths: model.columnWidths,
    },
    formulaGuard: features.formulaGuard,
    ...(modules.length > 0 ? { modules } : {}),
    capabilities: toSimpleCapabilities(features),
  });
}

/** Runtime capabilities implied by the resolved Prebuilt features. */
export function toSimpleCapabilities(features: ResolvedSimpleFeatures): DataGridCapabilities {
  return {
    editable: features.editing,
    selectable: features.selection !== false,
    rangeSelectable: features.selection === "range",
    clipboard: features.clipboard,
  };
}

export function toExternalColumn<TRow, TRowId>(
  column: DataGridColumn<TRow, TRowId, string>,
): DataGridResolvedColumn<TRow, unknown, string> {
  return {
    id: column.id,
    header: humanizeColumnId(column.id),
    getValue: (row: TRow) => column.getValue(row),
  };
}
