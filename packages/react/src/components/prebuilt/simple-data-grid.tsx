import { useCallback, useMemo, useRef, useState } from "react";
import type { ReactElement } from "react";
import { createDataGrid } from "../../create-data-grid";
import { useDataGridView } from "../../hooks/hooks";
import {
  humanizeColumnId,
  isSimpleColumnEditable,
  resolveSimpleColumns,
  validateSimpleCellChange,
  validateSimpleEdit,
} from "./simple-columns";
import type { SimpleColumnModel } from "./simple-columns";
import {
  resolveSimpleFeatures,
  resolveSimplePresentationFeatures,
  type ResolvedSimpleFeatures,
} from "./simple-features";
import { PrebuiltGridView } from "./prebuilt-grid-view";
import type {
  DataGridColumns,
  DataGridExternalProps,
  DataGridFeatures,
  DataGridProps,
  DataGridResolvedColumn,
} from "./simple-types";
import type {
  DataGrid as DataGridInstance,
  DataGridCellChange,
  DataGridColumn,
  DataGridEditContext,
} from "../../types";
import { useIsomorphicLayoutEffect } from "../../use-isomorphic-layout-effect";

type SimpleCellChangeWriter<TRow, TRowId> = (
  change: DataGridCellChange<TRow, TRowId, string>,
) => void | Promise<void>;

type SimpleCellsChangeWriter<TRow, TRowId> = (
  changes: readonly DataGridCellChange<TRow, TRowId, string>[],
) => void | Promise<void>;

type PendingSimpleView<TRow, TRowId> = {
  readonly rows: readonly TRow[];
  readonly columns: DataGridColumns<TRow>;
  readonly model: SimpleColumnModel<TRow, TRowId>;
};

type LatestSimpleView<TRow, TRowId> = PendingSimpleView<TRow, TRowId> & {
  readonly features: ResolvedSimpleFeatures;
};

function toCellChange<TRow, TRowId>(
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

function createSimpleGrid<TRow, TRowId>(
  rows: readonly TRow[],
  model: SimpleColumnModel<TRow, TRowId>,
  modelRef: { current: SimpleColumnModel<TRow, TRowId> },
  features: ResolvedSimpleFeatures,
  getRowId: (row: TRow, index: number) => TRowId,
  cellWriterRef: { current: SimpleCellChangeWriter<TRow, TRowId> | undefined },
  cellsWriterRef: { current: SimpleCellsChangeWriter<TRow, TRowId> | undefined },
): DataGridInstance<TRow, TRowId, string> {
  const editingEnabled = features.editing;
  const batchWriterAvailable = cellsWriterRef.current !== undefined;

  return createDataGrid<TRow, TRowId, string>({
    rows,
    columns: model.coreColumns,
    getRowId,
    ...(editingEnabled
      ? {
          validateEdit: (context: DataGridEditContext<TRow, TRowId, string>) =>
            validateSimpleEdit(modelRef.current, context),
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
        }
      : {}),
    ...(batchWriterAvailable
      ? {
          validateCellChange: (change: DataGridCellChange<TRow, TRowId, string>) =>
            validateSimpleCellChange(modelRef.current, change),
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
    capabilities: {
      editable: editingEnabled,
      selectable: features.selection !== false,
      rangeSelectable: features.selection === "range",
      clipboard: features.clipboard,
    },
  });
}

function toExternalColumn<TRow, TRowId>(
  column: DataGridColumn<TRow, TRowId, string>,
): DataGridResolvedColumn<TRow, unknown, string> {
  return {
    id: column.id,
    header: humanizeColumnId(column.id),
    getValue: (row: TRow) => column.getValue(row),
  };
}

/**
 * The existing adapter-owned grid instance type, re-exported from the
 * component module so the public `DataGrid` name remains both a value and a
 * type.
 */
export type DataGrid<TRow, TRowId, TColumnId = string> = DataGridInstance<TRow, TRowId, TColumnId>;

/**
 * Managed Prebuilt grid: creates and owns one instance from rows, columns, and
 * configuration, then renders it through the shared Prebuilt view and Base
 * Components.
 */
function ManagedDataGrid<TRow, TRowId>(props: DataGridProps<TRow, TRowId>): ReactElement {
  const {
    rows,
    columns,
    getRowId,
    onCellChange,
    onCellsChange,
    features,
    editable,
    clipboard,
    history,
    rowProps,
    getRowHeader,
    onGridReady,
    defaultActiveCell,
    emptyState,
    className,
    style,
    ...rest
  } = props;
  const getRowIdRef = useRef(getRowId);
  getRowIdRef.current = getRowId;
  const onGridReadyRef = useRef(onGridReady);
  onGridReadyRef.current = onGridReady;
  const cellWriterRef = useRef<SimpleCellChangeWriter<TRow, TRowId> | undefined>(onCellChange);
  cellWriterRef.current = onCellChange;
  const cellsWriterRef = useRef<SimpleCellsChangeWriter<TRow, TRowId> | undefined>(onCellsChange);
  cellsWriterRef.current = onCellsChange;

  const model = useMemo(() => resolveSimpleColumns<TRow, TRowId>(columns), [columns]);
  const requestedFeatures = useMemo<DataGridFeatures | undefined>(() => {
    if (editable === undefined && clipboard === undefined && history === undefined) {
      return features;
    }

    return {
      ...features,
      ...(editable !== undefined && features?.editing === undefined ? { editing: editable } : {}),
      ...(clipboard !== undefined && features?.clipboard === undefined ? { clipboard } : {}),
      ...(history !== undefined && features?.history === undefined ? { history } : {}),
    };
  }, [clipboard, editable, features, history]);
  const resolvedFeatures = resolveSimpleFeatures(requestedFeatures, {
    hasEditableColumns: model.hasEditableColumns,
    hasSingleWriter: onCellChange !== undefined,
    hasBatchWriter: onCellsChange !== undefined,
  });
  const modelRef = useRef(model);
  const [grid, setGrid] = useState(() =>
    createSimpleGrid(
      rows,
      model,
      modelRef,
      resolvedFeatures,
      (row, index) => getRowIdRef.current(row, index),
      cellWriterRef,
      cellsWriterRef,
    ),
  );
  const [activeModel, setActiveModel] = useState(model);
  const view = useDataGridView(grid);

  const appliedRowsRef = useRef(rows);
  const appliedColumnsRef = useRef(columns);
  const pendingViewRef = useRef<PendingSimpleView<TRow, TRowId> | null>(null);
  const pendingRecreateRef = useRef(false);
  const instanceSignatureRef = useRef(resolvedFeatures.signature);
  const latestViewRef = useRef<LatestSimpleView<TRow, TRowId>>({
    rows,
    columns,
    model,
    features: resolvedFeatures,
  });
  latestViewRef.current = { rows, columns, model, features: resolvedFeatures };
  const mountedRef = useRef(true);
  const currentGridRef = useRef(grid);
  currentGridRef.current = grid;
  const readyGridRef = useRef<DataGridInstance<TRow, TRowId, string> | null>(null);
  const initialSelectionRef = useRef(false);

  const applyViewUpdate = useCallback(
    (next: PendingSimpleView<TRow, TRowId>): void => {
      if (!mountedRef.current) {
        return;
      }

      modelRef.current = next.model;
      grid.updateView({ rows: next.rows, columns: next.model.coreColumns });
      appliedRowsRef.current = next.rows;
      appliedColumnsRef.current = next.columns;
      setActiveModel(next.model);
    },
    [grid],
  );

  const recreateGridRef = useRef<() => void>(() => {});
  recreateGridRef.current = () => {
    if (!mountedRef.current) {
      return;
    }

    const oldGrid = grid;

    if (oldGrid.getState().editing !== null) {
      pendingRecreateRef.current = true;
      return;
    }

    const latest = latestViewRef.current;

    if (latest.features.signature === instanceSignatureRef.current) {
      pendingRecreateRef.current = false;
      return;
    }

    const oldState = oldGrid.getState();
    const nextGrid = createSimpleGrid(
      latest.rows,
      latest.model,
      modelRef,
      latest.features,
      (row, index) => getRowIdRef.current(row, index),
      cellWriterRef,
      cellsWriterRef,
    );

    if (latest.features.selection !== false && oldState.activeCell) {
      try {
        nextGrid.selectCell(oldState.activeCell);
      } catch {
        // The selected row/column may have been removed.
      }

      if (latest.features.selection === "range" && oldState.range) {
        try {
          nextGrid.setRange(oldState.range.anchor, oldState.range.focus);
        } catch {
          // The range may no longer be valid.
        }
      }
    }

    instanceSignatureRef.current = latest.features.signature;
    modelRef.current = latest.model;
    appliedRowsRef.current = latest.rows;
    appliedColumnsRef.current = latest.columns;
    pendingViewRef.current = null;
    pendingRecreateRef.current = false;
    setGrid(nextGrid);
    setActiveModel(latest.model);
  };

  useIsomorphicLayoutEffect(() => {
    if (resolvedFeatures.signature === instanceSignatureRef.current) {
      pendingRecreateRef.current = false;
      return;
    }

    if (grid.getState().editing !== null) {
      pendingRecreateRef.current = true;
      return;
    }

    recreateGridRef.current();
  }, [grid, resolvedFeatures.signature]);

  useIsomorphicLayoutEffect(() => {
    if (appliedRowsRef.current === rows && appliedColumnsRef.current === columns) {
      pendingViewRef.current = null;
      return;
    }

    const next = { rows, columns, model };

    if (grid.getState().editing !== null) {
      pendingViewRef.current = next;
      return;
    }

    applyViewUpdate(next);
  }, [applyViewUpdate, grid, rows, columns, model]);

  useIsomorphicLayoutEffect(() => {
    let scheduled = false;

    const unsubscribe = grid.subscribe(() => {
      if (scheduled) {
        return;
      }

      if (pendingRecreateRef.current) {
        if (grid.getState().editing !== null) {
          return;
        }

        scheduled = true;
        queueMicrotask(() => {
          scheduled = false;

          if (mountedRef.current) {
            recreateGridRef.current();
          }
        });
        return;
      }

      if (!pendingViewRef.current || grid.getState().editing !== null) {
        return;
      }

      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;

        const pending = pendingViewRef.current;

        if (!pending || !mountedRef.current || grid.getState().editing !== null) {
          return;
        }

        pendingViewRef.current = null;
        applyViewUpdate(pending);
      });
    });

    return () => {
      unsubscribe();
      pendingViewRef.current = null;
      pendingRecreateRef.current = false;
    };
  }, [applyViewUpdate, grid]);

  useIsomorphicLayoutEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      const previousGrid = grid;
      queueMicrotask(() => {
        // Dispose on real unmount or when this instance was replaced. Strict
        // Mode's cleanup/setup cycle keeps the same current instance alive.
        if (!mountedRef.current || currentGridRef.current !== previousGrid) {
          previousGrid.dispose();
        }
      });
    };
  }, [grid]);

  useIsomorphicLayoutEffect(() => {
    if (initialSelectionRef.current) {
      return;
    }

    initialSelectionRef.current = true;

    if (defaultActiveCell === undefined || defaultActiveCell === null) {
      return;
    }

    const currentView = grid.getView();
    const firstRowId = currentView.rowIds[0];
    const firstColumnId = currentView.columnIds[0];
    const cell =
      defaultActiveCell === "first"
        ? firstRowId !== undefined && firstColumnId !== undefined
          ? { rowId: firstRowId, columnId: firstColumnId }
          : null
        : defaultActiveCell;

    if (
      cell &&
      currentView.rowIds.includes(cell.rowId) &&
      currentView.columnIds.includes(cell.columnId)
    ) {
      grid.selectCell(cell);
    }
  }, [grid, defaultActiveCell]);

  useIsomorphicLayoutEffect(() => {
    if (readyGridRef.current === grid) {
      return;
    }

    readyGridRef.current = grid;
    onGridReadyRef.current?.(grid);
  }, [grid]);

  return (
    <PrebuiltGridView
      grid={grid}
      rows={view.rows}
      rowIds={view.rowIds}
      columns={activeModel.columns}
      selection={resolvedFeatures.selection}
      rowHeaders={resolvedFeatures.rowHeaders}
      columnResizing={resolvedFeatures.columnResizing}
      rowResizing={resolvedFeatures.rowResizing}
      {...(rowProps ? { rowProps } : {})}
      {...(getRowHeader ? { getRowHeader } : {})}
      {...(emptyState !== undefined ? { emptyState } : {})}
      {...(className !== undefined ? { className } : {})}
      {...(style !== undefined ? { style } : {})}
      tableProps={rest}
    />
  );
}

/**
 * External-instance Prebuilt grid: renders an instance created with
 * `createDataGrid`. This component never creates or disposes that instance;
 * rows, columns, capabilities, editing, and history stay owned by the caller.
 */
function ExternalDataGrid<TRow, TRowId>(props: DataGridExternalProps<TRow, TRowId>): ReactElement {
  const {
    instance,
    grid: gridProp,
    features,
    rowProps,
    getRowHeader,
    onGridReady,
    emptyState,
    className,
    style,
    ...rest
  } = props;

  if (instance !== undefined && gridProp !== undefined) {
    throw new Error("DataGrid accepts either `instance` or deprecated `grid`, not both.");
  }

  const grid = instance ?? gridProp;

  if (!grid) {
    throw new Error("DataGrid external mode requires an `instance` (or deprecated `grid`) prop.");
  }

  const view = useDataGridView(grid);
  const columns = useMemo(() => view.columns.map(toExternalColumn), [view.columns]);
  const capabilities = grid.getCapabilities();
  const selection = !capabilities.selectable
    ? false
    : capabilities.rangeSelectable
      ? "range"
      : "cell";
  const { rowResizing, rowHeaders, columnResizing } = resolveSimplePresentationFeatures(features);
  const onGridReadyRef = useRef(onGridReady);
  onGridReadyRef.current = onGridReady;
  const readyGridRef = useRef<DataGridInstance<TRow, TRowId, string> | null>(null);

  useIsomorphicLayoutEffect(() => {
    if (readyGridRef.current === grid) {
      return;
    }

    readyGridRef.current = grid;
    onGridReadyRef.current?.(grid);
  }, [grid]);

  return (
    <PrebuiltGridView
      grid={grid}
      rows={view.rows}
      rowIds={view.rowIds}
      columns={columns}
      selection={selection}
      rowHeaders={rowHeaders}
      columnResizing={columnResizing}
      rowResizing={rowResizing}
      {...(rowProps ? { rowProps } : {})}
      {...(getRowHeader ? { getRowHeader } : {})}
      {...(emptyState !== undefined ? { emptyState } : {})}
      {...(className !== undefined ? { className } : {})}
      {...(style !== undefined ? { style } : {})}
      tableProps={rest}
    />
  );
}

/**
 * Ready-to-use DataGrid. It either manages one instance from `rows`/`columns`
 * or renders an application-owned instance supplied through `instance`; it
 * never does both.
 */
export function DataGrid<TRow, TRowId>(
  props: DataGridProps<TRow, TRowId> | DataGridExternalProps<TRow, TRowId>,
): ReactElement {
  if (props.instance !== undefined || props.grid !== undefined) {
    const candidate = props as Record<string, unknown>;

    for (const managedProp of [
      "rows",
      "columns",
      "getRowId",
      "onCellChange",
      "onCellsChange",
      "defaultActiveCell",
      "editable",
      "clipboard",
      "history",
    ]) {
      if (candidate[managedProp] !== undefined) {
        throw new Error(
          "DataGrid accepts either an external `instance` or managed `rows`/`columns`/`getRowId` props, not both.",
        );
      }
    }

    return <ExternalDataGrid {...(props as DataGridExternalProps<TRow, TRowId>)} />;
  }

  return <ManagedDataGrid {...(props as DataGridProps<TRow, TRowId>)} />;
}
