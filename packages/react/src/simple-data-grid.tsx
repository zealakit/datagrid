import { useCallback, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactElement, ReactNode } from "react";
import {
  Grid,
  GridBody,
  GridCell,
  GridColumnHeader,
  GridColumnResizeHandle,
  GridCornerHeader,
  GridEditor,
  GridHeader,
  GridHeaderRow,
  GridRow,
  GridRowHeader,
  GridRowResizeHandle,
  GridSelectableColumnHeader,
} from "./components";
import { createDataGrid } from "./create-data-grid";
import { getDataGridRowProps } from "./a11y";
import { useDataGridView } from "./hooks";
import {
  humanizeColumnId,
  isSimpleColumnEditable,
  resolveSimpleColumns,
  validateSimpleCellChange,
  validateSimpleEdit,
} from "./simple-columns";
import type { SimpleColumnModel } from "./simple-columns";
import { resolveSimpleFeatures, type ResolvedSimpleFeatures } from "./simple-features";
import type { GridCellCustomProps, GridColumnHeaderProps } from "./component-types";
import type {
  DataGridCellCustomProps,
  DataGridCellRenderContext,
  DataGridColumnHeaderContext,
  DataGridColumns,
  DataGridProps,
  DataGridResolvedColumn,
  DataGridRowCustomProps,
  DataGridRowHeaderContext,
} from "./simple-types";
import type {
  DataGrid as DataGridInstance,
  DataGridCellChange,
  DataGridEditContext,
} from "./types";
import { useIsomorphicLayoutEffect } from "./use-isomorphic-layout-effect";
import { useDataGridColumnSize, useDataGridRowSize } from "./sizing";

const DEFAULT_COLUMN_WIDTH = 160;
const DEFAULT_ROW_HEIGHT = 36;
const MINIMUM_COLUMN_WIDTH = 80;
const MAXIMUM_COLUMN_WIDTH = 600;
const MINIMUM_ROW_HEIGHT = 28;
const MAXIMUM_ROW_HEIGHT = 160;
const ROW_HEADER_WIDTH = 48;
const GRID_MANAGED_TABLE_PROPERTIES = [
  "role",
  "tabIndex",
  "aria-rowcount",
  "aria-colcount",
  "aria-multiselectable",
  "aria-readonly",
] as const;

const columnResizeHandleStyle: CSSProperties = {
  position: "absolute",
  insetBlock: 0,
  insetInlineEnd: 0,
  width: 6,
  cursor: "col-resize",
  touchAction: "none",
};

const rowResizeHandleStyle: CSSProperties = {
  position: "absolute",
  insetInline: 0,
  bottom: 0,
  height: 6,
  cursor: "row-resize",
  touchAction: "none",
};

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

            throw new Error("Simple DataGrid editing requires onCellChange or onCellsChange.");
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
              throw new Error("Simple DataGrid batch writes require onCellsChange.");
            }

            return batch(changes);
          },
        }
      : {}),
    history: features.history ?? { enabled: false },
    sizing: {
      defaultColumnWidth: DEFAULT_COLUMN_WIDTH,
      defaultRowHeight: DEFAULT_ROW_HEIGHT,
      minimumColumnWidth: MINIMUM_COLUMN_WIDTH,
      maximumColumnWidth: MAXIMUM_COLUMN_WIDTH,
      minimumRowHeight: MINIMUM_ROW_HEIGHT,
      maximumRowHeight: MAXIMUM_ROW_HEIGHT,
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

function rowKey(rowId: unknown, index: number): string | number {
  return typeof rowId === "string" || typeof rowId === "number" ? rowId : `row-${index}`;
}

function columnLabel<TRow>(column: DataGridResolvedColumn<TRow, unknown, string>): string {
  if (typeof column.header === "string" && column.header.trim().length > 0) {
    return column.header;
  }

  return humanizeColumnId(column.id);
}

function renderHeader<TRow>(
  column: DataGridResolvedColumn<TRow, unknown, string>,
  columnIndex: number,
): ReactNode {
  if (typeof column.header === "function") {
    return column.header({
      column,
      columnIndex: columnIndex + 1,
    });
  }

  return column.header ?? humanizeColumnId(column.id);
}

function joinClassNames(...values: readonly (string | undefined)[]): string {
  return values.filter((value): value is string => Boolean(value)).join(" ");
}

function resolveCellProps<TRow>(
  column: DataGridResolvedColumn<TRow, unknown, string>,
  context: DataGridCellRenderContext<TRow, unknown>,
): DataGridCellCustomProps | undefined {
  const props = column.cellProps;

  if (!props) {
    return undefined;
  }

  return typeof props === "function" ? props(context) : props;
}

function resolveHeaderProps<TRow>(
  column: DataGridResolvedColumn<TRow, unknown, string>,
  context: DataGridColumnHeaderContext<TRow, unknown>,
): Record<string, unknown> | undefined {
  const props = column.headerProps;

  if (!props) {
    return undefined;
  }

  const resolved = typeof props === "function" ? props(context) : props;
  const safe: Record<string, unknown> = { ...resolved };

  for (const key of [
    "role",
    "tabIndex",
    "aria-colindex",
    "aria-selected",
    "aria-readonly",
    "scope",
    "children",
  ]) {
    delete safe[key];
  }

  for (const key of Object.keys(safe)) {
    if (key.startsWith("on")) {
      delete safe[key];
    }
  }

  return safe;
}

function buildHeaderProps<TRow, TRowId>(
  column: DataGridResolvedColumn<TRow, unknown, string>,
  custom: Record<string, unknown> | undefined,
): GridColumnHeaderProps<TRow, TRowId, string> {
  const className = joinClassNames(
    "data-grid-simple__head-cell",
    typeof custom?.className === "string" ? custom.className : undefined,
  );
  const style = {
    ...(typeof custom?.style === "object" && custom.style !== null ? custom.style : {}),
    position: "relative" as const,
  };
  const safe = { ...(custom ?? {}) };

  delete safe.className;
  delete safe.style;

  return {
    ...safe,
    as: "th",
    columnId: column.id,
    scope: "col",
    className,
    style,
    "data-column-id": column.id,
  } as GridColumnHeaderProps<TRow, TRowId, string>;
}

function SimpleColumnWidth<TRow, TRowId>({
  grid,
  columnId,
}: {
  readonly grid: DataGridInstance<TRow, TRowId, string>;
  readonly columnId: string;
}): ReactElement {
  const { width } = useDataGridColumnSize(grid, columnId);

  return <col style={{ width }} />;
}

function SimpleRow<TRow, TRowId>({
  grid,
  row,
  rowId,
  rowIndex,
  dataIndex,
  columns,
  showRowHeaders,
  columnResizing,
  rowResizing,
  rowProps,
  getRowHeader,
}: {
  readonly grid: DataGridInstance<TRow, TRowId, string>;
  readonly row: TRow;
  readonly rowId: TRowId;
  readonly rowIndex: number;
  readonly dataIndex: number;
  readonly columns: readonly DataGridResolvedColumn<TRow, unknown, string>[];
  readonly showRowHeaders: boolean;
  readonly columnResizing: boolean;
  readonly rowResizing: boolean;
  readonly rowProps?: (context: {
    readonly row: TRow;
    readonly rowId: TRowId;
    readonly rowIndex: number;
  }) => DataGridRowCustomProps;
  readonly getRowHeader?: (context: DataGridRowHeaderContext<TRow, TRowId>) => ReactNode;
}): ReactElement {
  const { height } = useDataGridRowSize(grid, rowId);
  const rowKeyValue = String(rowId);
  const columnOffset = showRowHeaders ? 2 : 1;
  const customRowProps: Record<string, unknown> = {
    ...(rowProps?.({ row, rowId, rowIndex: dataIndex }) ?? {}),
  };

  delete customRowProps.role;
  delete customRowProps["aria-rowindex"];
  delete customRowProps.children;

  const rowClassName = joinClassNames(
    "data-grid-simple__row",
    typeof customRowProps.className === "string" ? customRowProps.className : undefined,
  );
  const rowStyle = {
    ...(typeof customRowProps.style === "object" && customRowProps.style !== null
      ? customRowProps.style
      : {}),
    height,
  };

  delete customRowProps.className;
  delete customRowProps.style;

  return (
    <GridRow<TRow, TRowId>
      {...(customRowProps as DataGridRowCustomProps)}
      as="tr"
      rowId={rowId}
      rowIndex={rowIndex}
      className={rowClassName}
      style={rowStyle}
      data-row-id={rowKeyValue}
    >
      {showRowHeaders ? (
        <GridRowHeader<TRow, TRowId>
          as="th"
          scope="row"
          className="data-grid-simple__row-head"
          style={{ position: "relative", width: ROW_HEADER_WIDTH }}
          data-row-id={rowKeyValue}
        >
          {({ row: headerRow, rowId: headerRowId, label, selected }) => {
            const rowLabel = label ?? String(dataIndex + 1);
            const headerContext: DataGridRowHeaderContext<TRow, TRowId> = {
              row: headerRow,
              rowId: headerRowId,
              rowIndex: dataIndex,
              label,
              selected,
            };

            return (
              <>
                {getRowHeader ? (
                  getRowHeader(headerContext)
                ) : (
                  <span className="data-grid-simple__row-head-label">{rowLabel}</span>
                )}
                {rowResizing ? (
                  <GridRowResizeHandle
                    className="data-grid-simple__row-resize"
                    aria-label={`Resize row ${rowLabel}`}
                    style={rowResizeHandleStyle}
                  />
                ) : null}
              </>
            );
          }}
        </GridRowHeader>
      ) : null}
      {columns.map((column, columnIndex) => {
        const customCellProps = column.cellProps
          ? ({
              row: cellRow,
              value,
              active,
              selected,
              editing,
              editable,
            }: {
              readonly row: TRow;
              readonly value: unknown;
              readonly active: boolean;
              readonly selected: boolean;
              readonly editing: boolean;
              readonly editable: boolean;
            }): GridCellCustomProps => {
              const context: DataGridCellRenderContext<TRow, unknown> = {
                row: cellRow,
                rowIndex: dataIndex,
                column,
                columnId: column.id,
                value,
                active,
                selected,
                editing,
                editable,
              };

              return resolveCellProps(column, context) as GridCellCustomProps;
            }
          : undefined;

        return (
          <GridCell<TRow, TRowId, string>
            key={column.id}
            as="td"
            columnId={column.id}
            columnIndex={columnIndex + columnOffset}
            className="data-grid-simple__cell"
            data-row-id={rowKeyValue}
            data-column-id={column.id}
            style={columnResizing ? { position: "relative" } : undefined}
            {...(customCellProps ? { customProps: customCellProps } : {})}
          >
            {({ row, value, active, selected, editing, editable }) => {
              if (editing) {
                return <GridEditor />;
              }

              if (column.cell) {
                const context: DataGridCellRenderContext<TRow, unknown> = {
                  row,
                  rowIndex: dataIndex,
                  column,
                  columnId: column.id,
                  value,
                  active,
                  selected,
                  editing,
                  editable,
                };

                return column.cell(context);
              }

              return (
                <span className="data-grid-simple__cell-content">
                  {column.formatValue
                    ? column.formatValue(value, row)
                    : value == null
                      ? ""
                      : String(value)}
                </span>
              );
            }}
          </GridCell>
        );
      })}
    </GridRow>
  );
}

/**
 * The existing Advanced grid instance type, re-exported from the component
 * module so the public `DataGrid` name remains both a value and a type.
 */
export type DataGrid<TRow, TRowId, TColumnId = string> = DataGridInstance<TRow, TRowId, TColumnId>;

/**
 * Convenience entry point over the existing Advanced instance and Components
 * API. It owns one managed instance; selection, focus, keyboard navigation,
 * clipboard, history, sizing, and subscriptions remain the existing
 * implementations.
 */
export function DataGrid<TRow, TRowId>(props: DataGridProps<TRow, TRowId>): ReactElement {
  const {
    rows,
    columns,
    getRowId,
    onCellChange,
    onCellsChange,
    features,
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
  const resolvedFeatures = resolveSimpleFeatures(features, {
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

  const activeRows = view.rows;
  const activeColumns = activeModel.columns;
  const showRowHeaders = resolvedFeatures.rowHeaders;
  const showColumnResizing = resolvedFeatures.columnResizing;
  const useSelectableHeader = showColumnResizing || resolvedFeatures.selection === "range";
  const hasColumns = activeColumns.length > 0;
  const hasRows = activeRows.length > 0;
  const showEmpty = !hasColumns || !hasRows;
  const rowCount = (showEmpty ? 1 : activeRows.length) + 1;
  const columnCount = Math.max(activeColumns.length, 1) + (showRowHeaders ? 1 : 0);
  const columnOffset = showRowHeaders ? 2 : 1;
  const tableClassName = className
    ? `data-grid-simple__table ${className}`
    : "data-grid-simple__table";
  const emptyContent = emptyState ?? (hasColumns ? "No rows" : "No columns");
  const gridTableProps = { ...rest };

  for (const property of GRID_MANAGED_TABLE_PROPERTIES) {
    delete (gridTableProps as Record<string, unknown>)[property];
  }

  return (
    <Grid
      grid={grid}
      as="table"
      className={tableClassName}
      style={style}
      rowCount={rowCount}
      columnCount={columnCount}
      data-data-grid-simple=""
      {...gridTableProps}
    >
      <colgroup>
        {showRowHeaders ? <col style={{ width: ROW_HEADER_WIDTH }} /> : null}
        {activeColumns.map((column) => (
          <SimpleColumnWidth key={column.id} grid={grid} columnId={column.id} />
        ))}
      </colgroup>
      <GridHeader as="thead" className="data-grid-simple__head">
        <GridHeaderRow as="tr" rowIndex={1} className="data-grid-simple__head-row">
          {showRowHeaders ? (
            resolvedFeatures.selection === "range" ? (
              <GridCornerHeader
                as="th"
                className="data-grid-simple__corner-head"
                style={{ width: ROW_HEADER_WIDTH }}
                aria-label="Select entire grid"
              />
            ) : (
              <th
                scope="col"
                className="data-grid-simple__corner-head"
                style={{ width: ROW_HEADER_WIDTH }}
              />
            )
          ) : null}
          {activeColumns.map((column, columnIndex) => {
            const label = columnLabel(column);
            const headerContent = (
              <>
                {renderHeader(column, columnIndex)}
                {showColumnResizing ? (
                  <GridColumnResizeHandle
                    className="data-grid-simple__column-resize"
                    aria-label={`Resize ${label} column`}
                    style={columnResizeHandleStyle}
                  />
                ) : null}
              </>
            );
            const headerContext: DataGridColumnHeaderContext<TRow, unknown> = {
              column,
              columnIndex: columnIndex + 1,
            };
            const sharedProps = {
              ...buildHeaderProps<TRow, TRowId>(column, resolveHeaderProps(column, headerContext)),
              columnIndex: columnIndex + columnOffset,
            };

            return useSelectableHeader ? (
              <GridSelectableColumnHeader<TRow, TRowId, string> key={column.id} {...sharedProps}>
                {headerContent}
              </GridSelectableColumnHeader>
            ) : (
              <GridColumnHeader<TRow, TRowId, string> key={column.id} {...sharedProps}>
                {headerContent}
              </GridColumnHeader>
            );
          })}
        </GridHeaderRow>
      </GridHeader>
      <GridBody as="tbody" className="data-grid-simple__body">
        {showEmpty ? (
          <tr
            {...getDataGridRowProps({ rowIndex: 2 })}
            className="data-grid-simple__row data-grid-simple__row--empty"
          >
            <td
              {...{
                role: "gridcell" as const,
                tabIndex: -1,
                colSpan: columnCount,
                className: "data-grid-simple__cell data-grid-simple__empty",
              }}
            >
              {emptyContent}
            </td>
          </tr>
        ) : (
          activeRows.map((row, index) => {
            const rowId = view.rowIds[index];

            if (rowId === undefined || row === undefined) {
              return null;
            }

            return (
              <SimpleRow<TRow, TRowId>
                key={rowKey(rowId, index)}
                grid={grid}
                row={row}
                rowId={rowId}
                rowIndex={index + 2}
                dataIndex={index}
                columns={activeColumns}
                showRowHeaders={showRowHeaders}
                columnResizing={showColumnResizing}
                rowResizing={resolvedFeatures.rowResizing}
                {...(rowProps ? { rowProps } : {})}
                {...(getRowHeader ? { getRowHeader } : {})}
              />
            );
          })
        )}
      </GridBody>
    </Grid>
  );
}
