/* oxlint-disable jsx-a11y/no-interactive-element-to-noninteractive-role -- presentational spacer and gutter cells inside the table are not interactive */
import { useMemo, useRef, useState } from "react";
import { exportDataGridCsv } from "../../../data-export/export.js";
import { downloadText } from "../../../data-export/export-hooks.js";
import { DataGridMessagesContext, useDataGridMessages } from "../messages/resolve.js";
import type { DataGridMessages } from "../messages/types.js";
import { useDataGridVirtualizer } from "../../../virtualization/virtualizer.js";
import { AUTO_VIRTUALIZATION_ROW_THRESHOLD } from "../features.js";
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
  ResolvedVirtualization,
  ResolvedExport,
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
  /** Resolved messages (defaults to English). */
  readonly messages?: DataGridMessages;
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
  /** Built-in row virtualization; automatic above `AUTO_VIRTUALIZATION_ROW_THRESHOLD` rows. */
  readonly virtualization?: ResolvedVirtualization;
  /** Adds an "Export CSV" context-menu action. */
  readonly exportCsv?: ResolvedExport;
  readonly tableProps: Omit<DataGridElementProps, "as" | "children">;
};

type PrebuiltGridViewBaseProps<TRow, TRowId> = Omit<
  PrebuiltGridViewProps<TRow, TRowId>,
  "frozenLayout" | "virtualization"
> & {
  readonly frozen?: DataGridFrozenLayout<TRowId, string>;
  /** Rendered row window: data indices with their offsets; spacers fill the gaps. */
  readonly windowing?: PrebuiltWindowing | undefined;
};

type PrebuiltWindowing = {
  readonly items: readonly {
    readonly index: number;
    readonly start: number;
    readonly size: number;
  }[];
  readonly totalHeight: number;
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
    windowing,
    exportCsv,
    tableProps,
  } = props;
  const messages = useDataGridMessages();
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
    labels: {
      copy: messages.copy,
      paste: messages.paste,
      cut: messages.cut,
      clear: messages.clearContents,
      "select-all": messages.selectAll,
      ...contextMenu?.labels,
    },
    actions: [
      ...(contextMenu?.actions ?? []),
      ...(exportCsv
        ? [
            {
              id: "export-csv",
              label: messages.exportCsv,
              group: "export",
              order: 150,
              onSelect: () => {
                const headers = new Map(
                  allColumns.map((column) => [column.id, columnLabel(column)] as const),
                );

                downloadText(
                  exportCsv.filename,
                  exportDataGridCsv(grid, {
                    scope: exportCsv.scope,
                    delimiter: exportCsv.delimiter,
                    bom: true,
                    getHeader: (id) => headers.get(id) ?? String(id),
                  }),
                );
              },
            },
          ]
        : []),
    ],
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
  const emptyContent = emptyState ?? (hasColumns ? messages.noRows : messages.noColumns);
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

  const renderRow = (index: number): ReactElement | null => {
    const row = rows[index];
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
  };

  const renderRows = (): ReactNode => {
    if (!windowing) {
      return rows.map((_, index) => renderRow(index));
    }

    const spacer = (key: string, height: number): ReactElement => (
      <tr key={key} data-data-grid-spacer="" style={{ height }}>
        <td role="presentation" colSpan={columnCount} style={{ padding: 0, border: 0 }} />
      </tr>
    );
    const nodes: ReactNode[] = [];
    let cursor = 0;

    for (const item of windowing.items) {
      if (item.start > cursor) {
        nodes.push(spacer(`spacer-${cursor}`, item.start - cursor));
      }

      nodes.push(renderRow(item.index));
      cursor = item.start + item.size;
    }

    if (windowing.totalHeight > cursor) {
      nodes.push(spacer("spacer-end", windowing.totalHeight - cursor));
    }

    return nodes;
  };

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
                  aria-label={messages.selectEntireGrid}
                />
              ) : (
                <td
                  role="presentation"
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
                      aria-label={messages.resizeColumn(label)}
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
            renderRows()
          )}
        </GridBody>
      </Grid>
      {pagination?.pager && grid.getModule("pagination") ? (
        <PrebuiltPager
          grid={grid}
          previousLabel={pagination.previousLabel}
          nextLabel={pagination.nextLabel}
          statusLabel={pagination.statusLabel}
          {...(pagination.renderPager ? { renderPager: pagination.renderPager } : {})}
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
  const { virtualization, messages, ...rest } = props;
  const enabled = virtualization
    ? virtualization.enabled
    : props.rows.length > AUTO_VIRTUALIZATION_ROW_THRESHOLD;

  const content =
    enabled && props.rows.length > 0 ? (
      <PrebuiltVirtualGridView<TRow, TRowId> {...rest} virtualization={virtualization} />
    ) : (
      <PrebuiltFrozenOrPlainView<TRow, TRowId> {...rest} />
    );

  return messages ? (
    <DataGridMessagesContext.Provider value={messages}>{content}</DataGridMessagesContext.Provider>
  ) : (
    content
  );
}

function PrebuiltFrozenOrPlainView<TRow, TRowId>(
  props: Omit<PrebuiltGridViewProps<TRow, TRowId>, "virtualization"> & {
    readonly windowing?: PrebuiltWindowing | undefined;
  },
): ReactElement {
  const { frozenLayout, ...rest } = props;

  if (frozenLayout === undefined) {
    return <PrebuiltGridViewBase<TRow, TRowId> {...rest} />;
  }

  return <PrebuiltFrozenGridView<TRow, TRowId> {...rest} frozenLayout={frozenLayout} />;
}

/**
 * Windowed rows inside an owned scroll viewport. The built-in virtualizer reads Core sizing (rows
 * already render their Core height), registers as the grid's `scrollToCell`, and keeps pinned
 * rows mounted. Aria row indices still use the full data position.
 */
function PrebuiltVirtualGridView<TRow, TRowId>(
  props: Omit<PrebuiltGridViewProps<TRow, TRowId>, "virtualization"> & {
    readonly virtualization: ResolvedVirtualization | undefined;
  },
): ReactElement {
  const { virtualization, ...rest } = props;
  const scrollRef = useRef<HTMLDivElement>(null);
  const pinnedRows = useOptionalPinnedRows<TRowId>(props.grid);
  const keepRowIds = useMemo(
    () => [...pinnedRows.top, ...pinnedRows.bottom],
    [pinnedRows.top, pinnedRows.bottom],
  );
  const virtualizer = useDataGridVirtualizer(props.grid, {
    scrollElementRef: scrollRef,
    keepRowIds,
    ...(virtualization?.overscan !== undefined ? { overscan: virtualization.overscan } : {}),
  });
  const windowing = useMemo(
    () => ({ items: virtualizer.rowItems, totalHeight: virtualizer.totalHeight }),
    [virtualizer.rowItems, virtualizer.totalHeight],
  );

  return (
    <div
      ref={scrollRef}
      className="data-grid-simple__viewport"
      style={{ overflow: "auto", height: virtualization?.height ?? 480 }}
    >
      <PrebuiltFrozenOrPlainView<TRow, TRowId> {...rest} windowing={windowing} />
    </div>
  );
}

function PrebuiltFrozenGridView<TRow, TRowId>(
  props: Omit<PrebuiltGridViewProps<TRow, TRowId>, "frozenLayout" | "virtualization"> & {
    readonly frozenLayout: DataGridFrozenLayoutOptions;
    readonly windowing?: PrebuiltWindowing | undefined;
  },
): ReactElement {
  const frozen = useDataGridFrozenLayout(props.grid, {
    ...props.frozenLayout,
    rowHeaderWidth: props.rowHeaders ? ROW_HEADER_WIDTH : 0,
  });

  return <PrebuiltGridViewBase<TRow, TRowId> {...props} frozen={frozen} />;
}
