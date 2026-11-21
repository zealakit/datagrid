import { useState } from "react";
import { useOptionalPinnedRows } from "../../../row-model/row-hooks.js";
import { CONTROLS_WIDTH, PrebuiltSelectAllCell } from "./prebuilt-row-controls.js";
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
  DataGridColumnLayoutApi,
  DataGridFrozenLayoutOptions,
  DataGridSortingApi,
} from "../../../types/index.js";
import {
  getDataGridColumnDragProps,
  getDataGridSortHeaderProps,
  useDataGridContainerWidth,
  useOptionalModuleState,
  useOptionalPinnedOffsets,
} from "../../../row-model/hooks.js";
import type {
  ResolvedColumnLayoutFeatures,
  ResolvedFilteringFeatures,
  ResolvedGroupingFeatures,
  ResolvedFillHandle,
  ResolvedRowFeatures,
  ResolvedPaginationFeatures,
  ResolvedTreeFeatures,
} from "../features.js";
import {
  PrebuiltColumnFilter,
  PrebuiltPager,
  PrebuiltQuickFilter,
  PrebuiltSortIndicator,
} from "./prebuilt-row-model-ui.js";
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
  /** Presentation of the quick filter and column filter inputs (needs the filtering module). */
  readonly filtering?: ResolvedFilteringFeatures;
  readonly pagination?: ResolvedPaginationFeatures;
  readonly tree?: ResolvedTreeFeatures;
  readonly grouping?: ResolvedGroupingFeatures;
  readonly columnLayout?: ResolvedColumnLayoutFeatures;
  readonly rowFeatures?: ResolvedRowFeatures;
  readonly fillHandle?: ResolvedFillHandle;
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
    columns: allColumns,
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
    filtering,
    pagination,
    tree,
    grouping,
    columnLayout,
    rowFeatures,
    fillHandle,
    tableProps,
  } = props;
  // Column layout (hide / order / pin) derives the displayed columns from the resolved ones.
  useOptionalModuleState(grid, "columns");
  const layoutApi = grid.getModule<DataGridColumnLayoutApi<string>>("columns")?.api;
  const columns = layoutApi
    ? layoutApi
        .getDisplayedColumnIds()
        .map((id) => allColumns.find((column) => column.id === id))
        .filter((column): column is NonNullable<typeof column> => column !== undefined)
    : allColumns;
  const headerRows = layoutApi ? layoutApi.getHeaderRows() : null;
  const headerRowCount = headerRows ? headerRows.length : 1;
  const pinnedOffsets = useOptionalPinnedOffsets<string>(grid);
  const pinnedStyle = (columnId: string) =>
    columnLayout?.pinnedStyles === false ? undefined : pinnedOffsets.getStyle(columnId);
  const pinnedRows = useOptionalPinnedRows<TRowId>(grid);
  const hasControls = Boolean(
    rowFeatures?.selection || rowFeatures?.detail || rowFeatures?.operations?.reorder,
  );
  const leading = (rowHeaders ? 1 : 0) + (hasControls ? 1 : 0);
  const pinnedRowStyle = (
    rowId: TRowId,
  ): { side: "top" | "bottom"; style: CSSProperties } | undefined => {
    const heightOf = (id: TRowId): number => grid.getRowHeight(id) ?? DEFAULT_PINNED_ROW_HEIGHT;
    const topIndex = pinnedRows.top.findIndex((id) => Object.is(id, rowId));

    if (topIndex >= 0) {
      const offset =
        headerRowCount * DEFAULT_PINNED_ROW_HEIGHT +
        pinnedRows.top.slice(0, topIndex).reduce((sum, id) => sum + heightOf(id), 0);

      return { side: "top", style: { position: "sticky", top: offset, zIndex: 1 } };
    }

    const bottomIndex = [...pinnedRows.bottom].reverse().findIndex((id) => Object.is(id, rowId));

    if (bottomIndex >= 0) {
      const offset = [...pinnedRows.bottom]
        .reverse()
        .slice(0, bottomIndex)
        .reduce((sum, id) => sum + heightOf(id), 0);

      return { side: "bottom", style: { position: "sticky", bottom: offset, zIndex: 1 } };
    }

    return undefined;
  };
  const [measureTarget, setMeasureTarget] = useState<HTMLElement | null>(null);

  useDataGridContainerWidth(
    grid,
    columns.some((column) => column.flex !== undefined) ? measureTarget : null,
  );

  // Re-render when the sort model changes; inert when the module is not installed.
  useOptionalModuleState(grid, "sorting");
  useOptionalModuleState(grid, "filtering");
  const sortingApi = grid.getModule<DataGridSortingApi<string>>("sorting")?.api;
  const filteringInstalled = grid.getModule("filtering") !== undefined;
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
  const rowCount = (showEmpty ? 1 : rows.length) + headerRowCount;
  const columnCount = Math.max(columns.length, 1) + leading;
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
      {filteringInstalled && filtering?.quickFilter ? (
        <PrebuiltQuickFilter grid={grid} label={filtering.quickFilterLabel} />
      ) : null}
      <Grid
        instance={grid}
        as="table"
        className={tableClassName}
        style={style}
        rowCount={rowCount}
        columnCount={columnCount}
        pasteOverflow="clip"
        clipboardFormats={["text", "html"]}
        pasteFill="tile"
        ref={(element: HTMLElement | null) => setMeasureTarget(element?.parentElement ?? null)}
        data-data-grid-simple=""
        {...(safeTableProps as Omit<DataGridElementProps, "as" | "children">)}
      >
        <colgroup>
          {rowHeaders ? <col style={{ width: ROW_HEADER_WIDTH }} /> : null}
          {hasControls ? <col style={{ width: CONTROLS_WIDTH }} /> : null}
          {columns.map((column) => (
            <PrebuiltColumnWidth key={column.id} grid={grid} columnId={column.id} />
          ))}
        </colgroup>
        <GridHeader as="thead" className="data-grid-simple__head">
          {headerRows && headerRowCount > 1
            ? headerRows.slice(0, -1).map((headerRow, level) => (
                <GridHeaderRow
                  as="tr"
                  key={`group-row-${headerRow.cells[0]?.depth ?? level}`}
                  rowIndex={level + 1}
                  className="data-grid-simple__head-row data-grid-simple__head-row--group"
                >
                  {leading > 0 ? <td role="presentation" colSpan={leading} /> : null}
                  {headerRow.cells.map((cell) =>
                    cell.kind === "empty" ? (
                      <td
                        key={`empty-${cell.colStart}`}
                        role="presentation"
                        colSpan={cell.colSpan}
                      />
                    ) : (
                      <th
                        key={`${String(cell.id)}-${cell.colStart}`}
                        scope="colgroup"
                        colSpan={cell.colSpan}
                        aria-colspan={cell.colSpan}
                        aria-colindex={cell.colStart + leading}
                        className="data-grid-simple__column-group"
                        data-group-id={String(cell.id)}
                        onClick={() => {
                          const first = cell.columnIds[0];
                          const last = cell.columnIds[cell.columnIds.length - 1];

                          if (selection === "range" && first !== undefined && last !== undefined) {
                            grid.selectColumns(first, last);
                          }
                        }}
                      >
                        {columnLayout?.groupHeader
                          ? columnLayout.groupHeader(String(cell.id))
                          : String(cell.id)}
                      </th>
                    ),
                  )}
                </GridHeaderRow>
              ))
            : null}
          <GridHeaderRow as="tr" rowIndex={headerRowCount} className="data-grid-simple__head-row">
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
            {hasControls && rowFeatures ? (
              <PrebuiltSelectAllCell grid={grid} rows={rowFeatures} />
            ) : null}
            {columns.map((column, columnIndex) => {
              const label = columnLabel(column);
              const sortable = sortingApi !== undefined && column.sortable !== false;
              const sortProps = sortable ? getDataGridSortHeaderProps(grid, column.id) : undefined;
              const headerContent = (
                <>
                  {renderHeader(column, columnIndex)}
                  {sortProps ? <PrebuiltSortIndicator direction={sortProps["data-sort"]} /> : null}
                  {filteringInstalled && filtering?.columnFilters ? (
                    <PrebuiltColumnFilter
                      grid={grid}
                      columnId={column.id}
                      label={filtering.columnFilterLabel(label)}
                    />
                  ) : null}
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
              const dragProps =
                layoutApi && columnLayout?.reorder !== false
                  ? getDataGridColumnDragProps(grid, column.id)
                  : undefined;
              const pinnedHeaderStyle = pinnedStyle(column.id);
              const sharedProps = {
                ...builtHeaderProps,
                ...(dragProps
                  ? {
                      "data-column-drag-id": dragProps["data-column-drag-id"],
                      onPointerDown: dragProps.onPointerDown,
                      onClickCapture: dragProps.onClickCapture,
                      onKeyDownCapture: dragProps.onKeyDown,
                    }
                  : {}),
                ...(pinnedHeaderStyle
                  ? { style: mergeStyles(builtHeaderProps.style, pinnedHeaderStyle) }
                  : {}),
                ...(sortProps
                  ? {
                      "aria-sort": sortProps["aria-sort"],
                      ...(sortProps["data-sort"] ? { "data-sort": sortProps["data-sort"] } : {}),
                      ...(sortProps["data-sort-index"]
                        ? { "data-sort-index": sortProps["data-sort-index"] }
                        : {}),
                      tabIndex: sortProps.tabIndex,
                      onClick: sortProps.onClick,
                      onKeyDown: sortProps.onKeyDown,
                    }
                  : {}),
                columnIndex: columnIndex + leading + 1,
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
              {...getDataGridRowProps({ rowIndex: headerRowCount + 1 })}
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
                  rowIndex={index + headerRowCount + 1}
                  dataIndex={index}
                  columns={columns}
                  showRowHeaders={rowHeaders}
                  columnResizing={columnResizing}
                  rowResizing={rowResizing}
                  getPinnedStyle={pinnedStyle}
                  hasControls={hasControls}
                  {...(fillHandle ? { fillHandle } : {})}
                  {...(rowFeatures ? { rowFeatures } : {})}
                  {...(pinnedRowStyle(rowId) ? { pinnedRow: pinnedRowStyle(rowId) as never } : {})}
                  {...(tree ? { toggleLabel: tree.toggleLabel } : {})}
                  {...(grouping ? { toggleLabel: grouping.toggleLabel, grouping } : {})}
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
      {pagination?.pager && grid.getModule("pagination") ? (
        <PrebuiltPager
          grid={grid}
          previousLabel={pagination.previousLabel}
          nextLabel={pagination.nextLabel}
          statusLabel={pagination.statusLabel}
        />
      ) : null}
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
const DEFAULT_PINNED_ROW_HEIGHT = 36;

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
