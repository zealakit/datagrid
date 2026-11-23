import { useDataGridMessages } from "../messages/resolve.js";
import {
  getDataGridGroupRowProps,
  getDataGridTreeRowProps,
  useOptionalModuleState,
} from "../../../row-model/hooks.js";
import type {
  ResolvedFillHandle,
  ResolvedGroupingFeatures,
  ResolvedRowFeatures,
} from "../features.js";
import { PrebuiltFillHandle, isFillCorner } from "./prebuilt-fill-handle.js";
import { PrebuiltDetailRow, PrebuiltRowControlsCell } from "./prebuilt-row-controls.js";
import { PrebuiltTreeToggle } from "./prebuilt-row-model-ui.js";
import type { CSSProperties, ReactElement, ReactNode } from "react";
import {
  GridCell,
  GridColumnResizeHandle,
  GridEditor,
  GridRow,
  GridRowHeader,
  GridRowResizeHandle,
} from "../../base/components.js";
import { useDataGridColumnSize, useDataGridRowSize } from "../../../sizing/sizing.js";
import { mergeStyles } from "../../base/props.js";
import { humanizeColumnId } from "../columns/columns.js";
import type { GridCellCustomProps, GridColumnHeaderProps } from "../../base/component-types.js";
import type {
  DataGridCellCustomProps,
  DataGridCellRenderContext,
  DataGridColumnHeaderContext,
  DataGridResolvedColumn,
  DataGridRowCustomProps,
  DataGridRowHeaderContext,
} from "../types.js";
import type {
  DataGrid as DataGridInstance,
  DataGridFrozenCellLayout,
  DataGridFrozenRowHeaderLayout,
} from "../../../types/index.js";

export const ROW_HEADER_WIDTH = 48;
export const GRID_MANAGED_TABLE_PROPERTIES = [
  "role",
  "tabIndex",
  "aria-rowcount",
  "aria-colcount",
  "aria-multiselectable",
  "aria-readonly",
] as const;

export const columnResizeHandleStyle: CSSProperties = {
  position: "absolute",
  insetBlock: 0,
  insetInlineEnd: 0,
  width: 6,
  cursor: "col-resize",
  touchAction: "none",
};

export const rowResizeHandleStyle: CSSProperties = {
  position: "absolute",
  insetInline: 0,
  bottom: 0,
  height: 6,
  cursor: "row-resize",
  touchAction: "none",
};

/** A stable string for any row ID, including the interned IDs of group headers and footers. */
export function rowIdText(rowId: unknown): string {
  if (typeof rowId === "object" && rowId !== null && "kind" in rowId && "path" in rowId) {
    const group = rowId as { kind: string; path: readonly unknown[] };

    return `${group.kind}:${group.path.map(String).join("/")}`;
  }

  return String(rowId);
}

export function rowKey(rowId: unknown, index: number): string | number {
  if (typeof rowId === "string" || typeof rowId === "number") {
    return rowId;
  }

  return typeof rowId === "object" && rowId !== null && "path" in rowId
    ? rowIdText(rowId)
    : `row-${index}`;
}

export function columnLabel<TRow>(column: DataGridResolvedColumn<TRow, unknown, string>): string {
  if (typeof column.header === "string" && column.header.trim().length > 0) {
    return column.header;
  }

  return humanizeColumnId(column.id);
}

export function renderHeader<TRow>(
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

export function joinClassNames(...values: readonly (string | undefined)[]): string {
  return values.filter((value): value is string => Boolean(value)).join(" ");
}

export function resolveCellProps<TRow>(
  column: DataGridResolvedColumn<TRow, unknown, string>,
  context: DataGridCellRenderContext<TRow, unknown>,
): DataGridCellCustomProps | undefined {
  const props = column.cellProps;

  if (!props) {
    return undefined;
  }

  return typeof props === "function" ? props(context) : props;
}

export function resolveHeaderProps<TRow>(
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

export function buildHeaderProps<TRow, TRowId>(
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

export function PrebuiltColumnWidth<TRow, TRowId>({
  grid,
  columnId,
}: {
  readonly grid: DataGridInstance<TRow, TRowId, string>;
  readonly columnId: string;
}): ReactElement {
  const { width } = useDataGridColumnSize(grid, columnId);

  return <col style={{ width }} />;
}

export function PrebuiltRow<TRow, TRowId>({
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
  getCellLayout,
  getRowHeaderLayout,
  toggleLabel,
  grouping,
  getPinnedStyle,
  hasControls,
  rowFeatures,
  pinnedRow,
  fillHandle,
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
  readonly getCellLayout?: (cell: {
    readonly rowId: TRowId;
    readonly columnId: string;
  }) => DataGridFrozenCellLayout<TRowId, string> | undefined;
  readonly getRowHeaderLayout?: (rowId: TRowId) => DataGridFrozenRowHeaderLayout<TRowId>;
  /** Present when tree data is enabled: label of the expand/collapse button. */
  readonly toggleLabel?: (expanded: boolean) => string;
  /** Present when grouping is enabled: header/footer rows are rendered by the grid itself. */
  readonly grouping?: ResolvedGroupingFeatures;
  /** Sticky style for pinned columns (column layout module). */
  readonly getPinnedStyle?: (columnId: string) => CSSProperties | undefined;
  /** A leading controls cell (checkbox, drag handle, detail toggle) precedes the data cells. */
  readonly hasControls?: boolean;
  readonly rowFeatures?: ResolvedRowFeatures;
  readonly fillHandle?: ResolvedFillHandle;
  /** Set for rows pinned to the top or bottom. */
  readonly pinnedRow?: { readonly side: "top" | "bottom"; readonly style: CSSProperties };
}): ReactElement {
  const messages = useDataGridMessages();

  useOptionalModuleState(grid, "grouping");
  const groupRow = grouping ? getDataGridGroupRowProps(grid, rowId) : undefined;
  const synthetic = groupRow !== undefined && groupRow.info.kind !== "data";
  // Re-render this row when nodes expand or collapse; inert without the tree module.
  useOptionalModuleState(grid, "tree");
  const treeRow = toggleLabel && !grouping ? getDataGridTreeRowProps(grid, rowId) : undefined;
  const { height } = useDataGridRowSize(grid, rowId);
  const rowHeaderLayout = getRowHeaderLayout?.(rowId);
  const rowKeyValue = rowIdText(rowId);
  const columnOffset = (showRowHeaders ? 2 : 1) + (hasControls ? 1 : 0);
  const customRowProps: Record<string, unknown> = {
    // Group headers and footers are not application rows: no application callback sees them.
    ...(synthetic ? {} : (rowProps?.({ row, rowId, rowIndex: dataIndex }) ?? {})),
  };

  delete customRowProps.role;

  if (treeRow) {
    Object.assign(customRowProps, treeRow.rowProps);
  }

  if (groupRow) {
    Object.assign(customRowProps, groupRow.rowProps);
  }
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
    ...(pinnedRow?.style ?? {}),
  };

  delete customRowProps.className;
  delete customRowProps.style;

  const rowElement = (
    <GridRow<TRow, TRowId>
      {...(customRowProps as DataGridRowCustomProps)}
      as="tr"
      rowId={rowId}
      rowIndex={rowIndex}
      className={rowClassName}
      style={rowStyle}
      data-row-id={rowKeyValue}
      {...(pinnedRow ? { "data-pinned-row": pinnedRow.side } : {})}
    >
      {showRowHeaders ? (
        <GridRowHeader<TRow, TRowId>
          as="th"
          scope="row"
          className="data-grid-simple__row-head"
          style={mergeStyles(
            { position: "relative", width: ROW_HEADER_WIDTH },
            rowHeaderLayout?.style,
          )}
          data-row-id={rowKeyValue}
          data-frozen-gutter="true"
          {...(rowHeaderLayout ? { "data-frozen-row": String(rowHeaderLayout.frozenRow) } : {})}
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
                {getRowHeader && !synthetic ? (
                  getRowHeader(headerContext)
                ) : (
                  <span className="data-grid-simple__row-head-label">{rowLabel}</span>
                )}
                {rowResizing ? (
                  <GridRowResizeHandle
                    className="data-grid-simple__row-resize"
                    aria-label={messages.resizeRow(rowLabel)}
                    style={rowResizeHandleStyle}
                  />
                ) : null}
              </>
            );
          }}
        </GridRowHeader>
      ) : null}
      {hasControls && rowFeatures ? (
        <PrebuiltRowControlsCell
          grid={grid}
          rowId={rowId}
          rows={rowFeatures}
          columnIndex={columnOffset - 1}
          synthetic={synthetic}
        />
      ) : null}
      {columns.map((column, columnIndex) => {
        const customCellProps =
          column.cellProps && !synthetic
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

        const frozenCell = getCellLayout?.({ rowId, columnId: column.id });
        const cellStyle = mergeStyles(
          columnResizing || rowResizing ? { position: "relative" } : undefined,
          frozenCell?.style,
          getPinnedStyle?.(column.id),
        );

        return (
          <GridCell<TRow, TRowId, string>
            key={column.id}
            as="td"
            columnId={column.id}
            columnIndex={columnIndex + columnOffset}
            className="data-grid-simple__cell"
            data-row-id={rowKeyValue}
            data-column-id={column.id}
            style={cellStyle}
            {...(frozenCell
              ? {
                  "data-frozen-column": String(frozenCell.frozenColumn),
                  "data-frozen-edge": frozenCell.frozenColumnEdge,
                  "data-frozen-region": frozenCell.region,
                }
              : {})}
            {...(customCellProps ? { customProps: customCellProps } : {})}
          >
            {({ row, value, active, selected, editing, editable, cellProps }) => {
              const content = editing ? (
                <GridEditor />
              ) : groupRow && synthetic ? (
                <span className="data-grid-simple__cell-content data-grid-simple__group-cell">
                  {groupRow.info.kind === "group" &&
                  grouping?.groupLabel &&
                  Object.is(column.id, groupRow.info.columnId)
                    ? grouping.groupLabel({
                        key: groupRow.info.key,
                        columnId: column.id,
                        count: groupRow.info.count ?? 0,
                      })
                    : value == null
                      ? ""
                      : String(value)}
                </span>
              ) : column.cell ? (
                column.cell({
                  row,
                  rowIndex: dataIndex,
                  column,
                  columnId: column.id,
                  value,
                  active,
                  selected,
                  editing,
                  editable,
                })
              ) : (
                <span className="data-grid-simple__cell-content">
                  {column.formatValue
                    ? column.formatValue(value, row)
                    : value == null
                      ? ""
                      : String(value)}
                </span>
              );

              return (
                <>
                  {groupRow && toggleLabel && columnIndex === 0 ? (
                    <PrebuiltTreeToggle
                      depth={groupRow.info.depth}
                      canExpand={groupRow.info.kind === "group"}
                      expanded={groupRow.info.expanded}
                      label={toggleLabel(groupRow.info.expanded)}
                      onToggle={groupRow.toggle}
                    />
                  ) : null}
                  {treeRow && toggleLabel && columnIndex === 0 ? (
                    <PrebuiltTreeToggle
                      depth={treeRow.rowProps["data-tree-depth"]}
                      canExpand={treeRow.rowProps["aria-expanded"] !== undefined}
                      expanded={treeRow.rowProps["aria-expanded"] === true}
                      label={toggleLabel(treeRow.rowProps["aria-expanded"] === true)}
                      onToggle={treeRow.toggle}
                    />
                  ) : null}
                  {content}
                  {fillHandle &&
                  !editing &&
                  !synthetic &&
                  isFillCorner(cellProps, active, selected) ? (
                    <PrebuiltFillHandle grid={grid} fill={fillHandle} />
                  ) : null}
                  {columnResizing ? (
                    <GridColumnResizeHandle
                      columnId={column.id}
                      className="data-grid-simple__column-resize data-grid-simple__column-resize--cell"
                      aria-hidden="true"
                      style={columnResizeHandleStyle}
                    />
                  ) : null}
                  {rowResizing ? (
                    <GridRowResizeHandle
                      className="data-grid-simple__row-resize data-grid-simple__row-resize--cell"
                      aria-hidden="true"
                      style={rowResizeHandleStyle}
                    />
                  ) : null}
                </>
              );
            }}
          </GridCell>
        );
      })}
    </GridRow>
  );

  if (!rowFeatures?.detail || synthetic) {
    return rowElement;
  }

  return (
    <>
      {rowElement}
      <PrebuiltDetailRow
        grid={grid}
        row={row}
        rowId={rowId}
        rows={rowFeatures}
        colSpan={columns.length + columnOffset - 1}
      />
    </>
  );
}
