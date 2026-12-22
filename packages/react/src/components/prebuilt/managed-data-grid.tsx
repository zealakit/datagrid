import { useCallback, useMemo, useRef, useState } from "react";
import type { ReactElement } from "react";
import { useDataGridView } from "../../state/hooks.js";
import { useIsomorphicLayoutEffect } from "../../shared/use-isomorphic-layout-effect.js";
import type { DataGrid as DataGridInstance } from "../../types/index.js";
import { PrebuiltGridView } from "./view/prebuilt-grid-view.js";
import { resolveSimpleColumns } from "./columns/columns.js";
import { sameColumnDefinitions, warnOnce } from "../../diagnostics/diagnostics.js";
import { resolveDataGridMessages } from "./messages/resolve.js";
import { resolveExport, resolveSimpleFeatures, resolveVirtualization } from "./features.js";
import {
  createSimpleGrid,
  toSimpleCapabilities,
  type LatestSimpleView,
  type PendingSimpleView,
  type SimpleCellChangeWriter,
  type SimpleCellsChangeWriter,
} from "./data-grid-helpers.js";
import type { DataGridFeatures, DataGridProps } from "./types.js";

/**
 * Managed Prebuilt grid: creates and owns one instance from rows, columns, and
 * configuration, then renders it through the shared Prebuilt view and Base
 * Components.
 */
export function ManagedDataGrid<TRow, TRowId>(props: DataGridProps<TRow, TRowId>): ReactElement {
  const {
    rows,
    columns,
    getRowId,
    onCellChange,
    onCellsChange,
    features,
    editingBehavior,
    contextMenu,
    frozenLayout,
    editable,
    clipboard,
    history,
    rowProps,
    getRowHeader,
    onGridReady,
    defaultActiveCell,
    emptyState,
    messages: messageOverrides,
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
  const messages = useMemo(() => resolveDataGridMessages(messageOverrides), [messageOverrides]);
  const messagesRef = useRef(messages);

  messagesRef.current = messages;

  const resolvedFeatures = resolveSimpleFeatures(requestedFeatures, {
    messages,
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
      messagesRef,
    ),
  );
  const [activeModel, setActiveModel] = useState(model);
  const view = useDataGridView(grid);

  const appliedRowsRef = useRef(rows);
  const appliedColumnsRef = useRef(columns);
  const pendingViewRef = useRef<PendingSimpleView<TRow, TRowId> | null>(null);
  const pendingRecreateRef = useRef(false);
  const resolvedVirtualization = resolveVirtualization(requestedFeatures);
  const instanceSignatureRef = useRef(resolvedFeatures.signature);
  const latestViewRef = useRef<LatestSimpleView<TRow, TRowId>>({
    rows,
    columns,
    model,
    features: resolvedFeatures,
  });
  latestViewRef.current = { rows, columns, model, features: resolvedFeatures };
  const columnChurnRef = useRef({ previous: columns, count: 0 });
  useIsomorphicLayoutEffect(() => {
    const churn = columnChurnRef.current;

    if (churn.previous === columns) {
      return;
    }

    churn.count = sameColumnDefinitions(churn.previous, columns) ? churn.count + 1 : 0;
    churn.previous = columns;

    if (churn.count >= 3) {
      warnOnce(
        "columns-identity-churn",
        "The columns array changes identity on every render although the definitions are " +
          "unchanged. Define columns outside the component or wrap them in useMemo to avoid " +
          "unnecessary view updates.",
        grid,
      );
    }
  }, [columns, grid]);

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
      messagesRef,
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

  // Capabilities are applied in place: the instance keeps its selection, history and sizing.
  useIsomorphicLayoutEffect(() => {
    grid.setCapabilities(toSimpleCapabilities(resolvedFeatures));
  }, [
    grid,
    resolvedFeatures.selection,
    resolvedFeatures.editing,
    resolvedFeatures.clipboard.copy,
    resolvedFeatures.clipboard.cut,
    resolvedFeatures.clipboard.paste,
  ]);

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

  const manualRowCount = resolvedFeatures.pagination?.manual
    ? resolvedFeatures.pagination.rowCount
    : undefined;
  useIsomorphicLayoutEffect(() => {
    if (manualRowCount === undefined) {
      return;
    }

    grid
      .getModule<{ setRowCount(count: number): void }, unknown>("pagination")
      ?.api.setRowCount(manualRowCount);
  }, [grid, manualRowCount]);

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
      {...(resolvedFeatures.filtering ? { filtering: resolvedFeatures.filtering } : {})}
      {...(resolvedFeatures.pagination ? { pagination: resolvedFeatures.pagination } : {})}
      {...(resolvedFeatures.tree ? { tree: resolvedFeatures.tree } : {})}
      {...(resolvedFeatures.grouping ? { grouping: resolvedFeatures.grouping } : {})}
      {...(resolvedFeatures.columns ? { columnLayout: resolvedFeatures.columns } : {})}
      {...(resolvedFeatures.rows ? { rowFeatures: resolvedFeatures.rows } : {})}
      {...(resolvedFeatures.fillHandle ? { fillHandle: resolvedFeatures.fillHandle } : {})}
      {...(resolvedVirtualization ? { virtualization: resolvedVirtualization } : {})}
      {...(resolveExport(requestedFeatures)
        ? { exportCsv: resolveExport(requestedFeatures) as never }
        : {})}
      {...(rowProps ? { rowProps } : {})}
      {...(getRowHeader ? { getRowHeader } : {})}
      {...(editingBehavior !== undefined ? { editingBehavior } : {})}
      {...(contextMenu !== undefined ? { contextMenu } : {})}
      {...(frozenLayout !== undefined ? { frozenLayout } : {})}
      messages={messages}
      {...(emptyState !== undefined ? { emptyState } : {})}
      {...(className !== undefined ? { className } : {})}
      {...(style !== undefined ? { style } : {})}
      tableProps={rest}
    />
  );
}
