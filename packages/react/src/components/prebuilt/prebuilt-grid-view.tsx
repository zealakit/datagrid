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
} from "../base/components";
import { getDataGridRowProps } from "../../a11y";
import { useDataGridColumnSize, useDataGridRowSize } from "../../sizing";
import { humanizeColumnId } from "./simple-columns";
import type {
  DataGridElementProps,
  GridCellCustomProps,
  GridColumnHeaderProps,
} from "../base/component-types";
import type {
  DataGridCellCustomProps,
  DataGridCellRenderContext,
  DataGridColumnHeaderContext,
  DataGridResolvedColumn,
  DataGridRowCustomProps,
  DataGridRowHeaderContext,
  DataGridSelectionMode,
} from "./simple-types";
import type { DataGrid as DataGridInstance } from "../../types";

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

function PrebuiltColumnWidth<TRow, TRowId>({
  grid,
  columnId,
}: {
  readonly grid: DataGridInstance<TRow, TRowId, string>;
  readonly columnId: string;
}): ReactElement {
  const { width } = useDataGridColumnSize(grid, columnId);

  return <col style={{ width }} />;
}

function PrebuiltRow<TRow, TRowId>({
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
  readonly tableProps: Omit<DataGridElementProps, "as" | "children">;
};

/**
 * Shared Prebuilt table renderer. Both the managed and external-instance
 * variants use this exact markup so interaction, accessibility, sizing, and
 * editing behavior cannot diverge.
 */
export function PrebuiltGridView<TRow, TRowId>(
  props: PrebuiltGridViewProps<TRow, TRowId>,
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
    tableProps,
  } = props;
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

  return (
    <Grid
      instance={grid}
      as="table"
      className={tableClassName}
      style={style}
      rowCount={rowCount}
      columnCount={columnCount}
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
            const sharedProps = {
              ...buildHeaderProps<TRow, TRowId>(column, resolveHeaderProps(column, headerContext)),
              columnIndex: columnIndex + (rowHeaders ? 2 : 1),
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
              />
            );
          })
        )}
      </GridBody>
    </Grid>
  );
}
