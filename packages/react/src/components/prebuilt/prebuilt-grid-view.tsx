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
} from "../base/components";
import { getDataGridRowProps } from "../../a11y";
import type { DataGridElementProps } from "../base/component-types";
import type {
  DataGridColumnHeaderContext,
  DataGridResolvedColumn,
  DataGridRowCustomProps,
  DataGridRowHeaderContext,
  DataGridSelectionMode,
} from "./simple-types";
import type { DataGrid as DataGridInstance } from "../../types";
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
} from "./prebuilt-grid-view-helpers";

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
