import type { CSSProperties, ReactElement, ReactNode } from "react";
import {
  Grid,
  GridBody,
  GridColumnHeader,
  GridColumnResizeHandle,
  GridCornerHeader,
  GridHeader,
  GridHeaderRow,
  GridSelectableColumnHeader,
} from "../../base/components.js";
import { getDataGridRowProps } from "../../../a11y/a11y.js";
import { useDataGridContextMenu } from "../../../context-menu/context-menu.js";
import { useDataGridEditInteraction } from "../../../editing/editing-interaction.js";
import { useDataGridFrozenLayout } from "../../../frozen-layout/frozen-layout.js";
import { composeEventHandlers, mergeStyles } from "../../base/props.js";
import type { DataGridElementProps } from "../../base/component-types.js";
import type {
  DataGridColumnHeaderContext,
  DataGridResolvedColumn,
  DataGridRowCustomProps,
  DataGridRowHeaderContext,
  DataGridSelectionMode,
} from "../types.js";
import type {
  DataGrid as DataGridInstance,
  DataGridContextMenuConfig,
  DataGridEditingBehavior,
  DataGridFrozenLayout,
  DataGridFrozenLayoutOptions,
} from "../../../types/index.js";
import { PrebuiltContextMenu } from "./prebuilt-context-menu.js";
import {
  buildHeaderProps,
  columnLabel,
  columnResizeHandleStyle,
  GRID_MANAGED_TABLE_PROPERTIES,
  PrebuiltColumnWidth,
  PrebuiltRow,
  renderHeader,
  resolveHeaderProps,
  ROW_HEADER_WIDTH,
  rowKey,
} from "./prebuilt-grid-view-helpers.js";

export type PrebuiltGridViewProps<TRow, TRowId> = {
  readonly grid: DataGridInstance<TRow, TRowId, string>;
  readonly rows: readonly TRow[];
  readonly rowIds: readonly TRowId[];
  readonly columns: readonly DataGridResolvedColumn<TRow, unknown, string>[];
  readonly selection: DataGridSelectionMode;
  readonly rowHeaders: boolean;
  readonly columnResizing: boolean;
  readonly rowResizing: boolean;
  readonly rowProps?: (context: {
    readonly row: TRow;
    readonly rowId: TRowId;
    readonly rowIndex: number;
  }) => DataGridRowCustomProps;
  readonly getRowHeader?: (context: DataGridRowHeaderContext<TRow, TRowId>) => ReactNode;
  readonly emptyState?: ReactNode;
  readonly className?: string;
  readonly style?: CSSProperties;
  readonly editingBehavior?: DataGridEditingBehavior;
  readonly contextMenu?: DataGridContextMenuConfig<TRow, TRowId, string>;
  readonly frozenLayout?: DataGridFrozenLayoutOptions;
  readonly tableProps: Omit<DataGridElementProps, "as" | "children">;
};

type PrebuiltGridViewBaseProps<TRow, TRowId> = Omit<
  PrebuiltGridViewProps<TRow, TRowId>,
  "frozenLayout"
> & {
  readonly frozen?: DataGridFrozenLayout<TRowId, string>;
};

/**
 * Shared Prebuilt table renderer. Both the managed and external-instance
 * variants use this exact markup so interaction, accessibility, sizing, and
 * editing behavior cannot diverge.
 */
function PrebuiltGridViewBase<TRow, TRowId>(
  props: PrebuiltGridViewBaseProps<TRow, TRowId>,
): ReactElement {
  const {
    grid,
    rows,
    rowIds,
    columns,
    selection,
    rowHeaders,
    columnResizing,
    rowResizing,
    rowProps,
    getRowHeader,
    emptyState,
    className,
    style,
    editingBehavior,
    contextMenu,
    frozen,
    tableProps,
  } = props;
  const frozenEnabled = frozen !== undefined;
  const editInteraction = useDataGridEditInteraction(grid, editingBehavior);
  const contextMenuEnabled = contextMenu !== undefined && contextMenu.enabled !== false;
  const contextMenuAdapter = useDataGridContextMenu(grid, {
    enabled: contextMenuEnabled,
    ...(contextMenu?.actions !== undefined ? { actions: contextMenu.actions } : {}),
    ...(contextMenu?.shouldOpen !== undefined ? { shouldOpen: contextMenu.shouldOpen } : {}),
    ...(contextMenu?.onOpen !== undefined ? { onOpen: contextMenu.onOpen } : {}),
    ...(contextMenu?.onClose !== undefined ? { onClose: contextMenu.onClose } : {}),
    ...(contextMenu?.onResult !== undefined ? { onResult: contextMenu.onResult } : {}),
  });
  const useSelectableHeader = columnResizing || selection === "range";
  const hasColumns = columns.length > 0;
  const hasRows = rows.length > 0;
  const showEmpty = !hasColumns || !hasRows;
  const rowCount = (showEmpty ? 1 : rows.length) + 1;
  const columnCount = Math.max(columns.length, 1) + (rowHeaders ? 1 : 0);
  const tableClassName = className
    ? `data-grid-simple__table ${className}`
    : "data-grid-simple__table";
  const emptyContent = emptyState ?? (hasColumns ? "No rows" : "No columns");
  const safeTableProps: Record<string, unknown> = { ...tableProps };

  for (const property of GRID_MANAGED_TABLE_PROPERTIES) {
    delete safeTableProps[property];
  }

  if (contextMenuEnabled) {
    safeTableProps.onContextMenu = composeEventHandlers(
      tableProps.onContextMenu,
      contextMenuAdapter.contextMenuProps.onContextMenu,
    );
    safeTableProps.onKeyDown = composeEventHandlers(
      tableProps.onKeyDown,
      contextMenuAdapter.contextMenuProps.onKeyDown,
    );
  }

  if (editingBehavior?.startOnDoubleClick) {
    safeTableProps.onDoubleClick = composeEventHandlers(
      tableProps.onDoubleClick,
      editInteraction.onDoubleClick,
    );
  }

  return (
    <>
      <Grid
        instance={grid}
        as="table"
        className={tableClassName}
        style={style}
        rowCount={rowCount}
        columnCount={columnCount}
        pasteOverflow="clip"
        data-data-grid-simple=""
        {...(safeTableProps as Omit<DataGridElementProps, "as" | "children">)}
      >
        <colgroup>
          {rowHeaders ? <col style={{ width: ROW_HEADER_WIDTH }} /> : null}
          {columns.map((column) => (
            <PrebuiltColumnWidth key={column.id} grid={grid} columnId={column.id} />
          ))}
        </colgroup>
        <GridHeader as="thead" className="data-grid-simple__head">
          <GridHeaderRow as="tr" rowIndex={1} className="data-grid-simple__head-row">
            {rowHeaders ? (
              selection === "range" ? (
                <GridCornerHeader
                  as="th"
                  className="data-grid-simple__corner-head"
                  style={mergeStyles(
                    { width: ROW_HEADER_WIDTH },
                    frozenEnabled ? frozen.getCornerStyle() : undefined,
                  )}
                  data-frozen-gutter="true"
                  aria-label="Select entire grid"
                />
              ) : (
                <th
                  scope="col"
                  className="data-grid-simple__corner-head"
                  style={mergeStyles(
                    { width: ROW_HEADER_WIDTH },
                    frozenEnabled ? frozen.getCornerStyle() : undefined,
                  )}
                  data-frozen-gutter="true"
                />
              )
            ) : null}
            {columns.map((column, columnIndex) => {
              const label = columnLabel(column);
              const headerContent = (
                <>
                  {renderHeader(column, columnIndex)}
                  {columnResizing ? (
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
              const headerLayout = frozenEnabled
                ? frozen.getHeaderCellLayout(column.id)
                : undefined;
              const builtHeaderProps = buildHeaderProps<TRow, TRowId>(
                column,
                resolveHeaderProps(column, headerContext),
              );
              const sharedProps = {
                ...builtHeaderProps,
                columnIndex: columnIndex + (rowHeaders ? 2 : 1),
                ...(headerLayout
                  ? {
                      "data-frozen-column": headerLayout.frozen ? "true" : undefined,
                      "data-frozen-edge": headerLayout.frozenColumnEdge,
                      "data-frozen-region": headerLayout.frozen ? "frozen-column" : undefined,
                      style: mergeStyles(builtHeaderProps.style, headerLayout.style),
                    }
                  : {}),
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
            rows.map((row, index) => {
              const rowId = rowIds[index];

              if (rowId === undefined || row === undefined) {
                return null;
              }

              return (
                <PrebuiltRow<TRow, TRowId>
                  key={rowKey(rowId, index)}
                  grid={grid}
                  row={row}
                  rowId={rowId}
                  rowIndex={index + 2}
                  dataIndex={index}
                  columns={columns}
                  showRowHeaders={rowHeaders}
                  columnResizing={columnResizing}
                  rowResizing={rowResizing}
                  {...(rowProps ? { rowProps } : {})}
                  {...(getRowHeader ? { getRowHeader } : {})}
                  {...(frozenEnabled
                    ? {
                        getCellLayout: frozen.getCellLayout,
                        getRowHeaderLayout: frozen.getRowHeaderLayout,
                      }
                    : {})}
                />
              );
            })
          )}
        </GridBody>
      </Grid>
      {contextMenu && contextMenuEnabled ? (
        <PrebuiltContextMenu config={contextMenu} menu={contextMenuAdapter} />
      ) : null}
    </>
  );
}

/**
 * Prebuilt table renderer. Frozen layout is composed in a dedicated component so
 * grids that do not opt in do not subscribe to sizing/header changes for it.
 */
export function PrebuiltGridView<TRow, TRowId>(
  props: PrebuiltGridViewProps<TRow, TRowId>,
): ReactElement {
  const { frozenLayout, ...rest } = props;

  if (frozenLayout === undefined) {
    return <PrebuiltGridViewBase<TRow, TRowId> {...rest} />;
  }

  return <PrebuiltFrozenGridView<TRow, TRowId> {...rest} frozenLayout={frozenLayout} />;
}

function PrebuiltFrozenGridView<TRow, TRowId>(
  props: Omit<PrebuiltGridViewProps<TRow, TRowId>, "frozenLayout"> & {
    readonly frozenLayout: DataGridFrozenLayoutOptions;
  },
): ReactElement {
  const frozen = useDataGridFrozenLayout(props.grid, {
    ...props.frozenLayout,
    rowHeaderWidth: props.rowHeaders ? ROW_HEADER_WIDTH : 0,
  });

  return <PrebuiltGridViewBase<TRow, TRowId> {...props} frozen={frozen} />;
}
