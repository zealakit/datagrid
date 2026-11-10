import { useCallback } from "react";
import type {
  CSSProperties,
  ClipboardEvent as ReactClipboardEvent,
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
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
  useDataGridColumnSize,
  useDataGridContextMenu,
  useDataGridHeaderConfig,
  useDataGridRowSize,
} from "@zealakit/data-grid-react";
import type {
  DataGridClipboardOperationResult,
  GridColumnHeaderProps,
} from "@zealakit/data-grid-react";
import { AdvancedContextMenu } from "./advanced-context-menu";
import type { AdvancedGrid } from "./create-advanced-grid";
import { CellContent } from "./cell-renderers";
import { blocksGridKey, parseCellAddress } from "./grid-interactions";
import { frozenColumnLeft, frozenRowTop, type FeatureFlags } from "./layout";
import {
  COLUMNS_IN_ORDER,
  COLUMN_ORDER,
  columnHeaderLabel,
  type AdvancedColumnId,
  type ColumnDefinition,
  type Employee,
} from "./model";
import type { SortState } from "./view-model";

const INTERACTIVE_SELECTOR = [
  "input",
  "textarea",
  "select",
  "button",
  "a",
  '[contenteditable="true"]',
  '[role="textbox"]',
  '[role="button"]',
].join(",");

function ColumnWidth({
  grid,
  columnId,
}: {
  readonly grid: AdvancedGrid;
  readonly columnId: AdvancedColumnId;
}) {
  const { width } = useDataGridColumnSize(grid, columnId);

  return <col style={{ width }} />;
}

function useFrozenLeft(
  grid: AdvancedGrid,
  columnId: AdvancedColumnId,
  frozenColumnIds: readonly AdvancedColumnId[],
  gutterWidth: number,
): number | null {
  const index = frozenColumnIds.indexOf(columnId);
  const previousId = index > 0 ? (frozenColumnIds[index - 1] ?? columnId) : columnId;
  const previous = useDataGridColumnSize(grid, previousId);

  if (index < 0) {
    return null;
  }

  return frozenColumnLeft(
    frozenColumnIds,
    new Map([[previousId, previous.width]]),
    gutterWidth,
    columnId,
  );
}

function freezeStyle(frozenLeft: number | null): CSSProperties | null {
  return frozenLeft === null ? null : ({ "--adg-freeze-left": `${frozenLeft}px` } as CSSProperties);
}

type CellBaseProps = {
  readonly grid: AdvancedGrid;
  readonly row: Employee;
  readonly column: ColumnDefinition;
  readonly columnIndex: number;
  readonly features: FeatureFlags;
  readonly frozenLeft: number | null;
};

function CellBase({ grid, row, column, columnIndex, features, frozenLeft }: CellBaseProps) {
  const style = freezeStyle(frozenLeft);
  const className = [
    "adg-cell",
    column.align === "right" ? "is-align-right" : "",
    column.align === "center" ? "is-align-center" : "",
    frozenLeft === null ? "" : "is-frozen-col",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <GridCell<Employee, number, AdvancedColumnId>
      as="td"
      columnId={column.id}
      columnIndex={columnIndex}
      className={className}
      data-row-id={row.id}
      data-column-id={column.id}
      data-testid={`adg-cell-${row.id}-${column.id}`}
      {...(style ? { style } : {})}
      {...(features.editing
        ? {
            onDoubleClick: () => {
              grid.beginEdit({ rowId: row.id, columnId: column.id });
            },
          }
        : {})}
    >
      {({ editing }) =>
        editing ? (
          <div className="adg-editor-host">
            <GridEditor />
          </div>
        ) : (
          <>
            <CellContent row={row} columnId={column.id} />
            {/* Pointer-only duplicates of the header handles: the accessible,
                keyboard-operable resize controls stay in the header row. */}
            {features.columnResize ? (
              <GridColumnResizeHandle
                columnId={column.id}
                className="adg-cell-col-resize"
                aria-hidden="true"
                tabIndex={-1}
                data-testid={`adg-cell-resize-col-${row.id}-${column.id}`}
              />
            ) : null}
            {features.rowResize ? (
              <GridRowResizeHandle
                className="adg-cell-row-resize"
                aria-hidden="true"
                tabIndex={-1}
                data-testid={`adg-cell-resize-row-${row.id}-${column.id}`}
              />
            ) : null}
          </>
        )
      }
    </GridCell>
  );
}

type DataCellProps = Omit<CellBaseProps, "frozenLeft">;

type FrozenWrapProps = DataCellProps & {
  readonly frozenColumnIds: readonly AdvancedColumnId[];
  readonly gutterWidth: number;
};

function PlainCell(props: DataCellProps) {
  return <CellBase {...props} frozenLeft={null} />;
}

function FrozenCell({ frozenColumnIds, gutterWidth, ...rest }: FrozenWrapProps) {
  const left = useFrozenLeft(rest.grid, rest.column.id, frozenColumnIds, gutterWidth);

  return <CellBase {...rest} frozenLeft={left} />;
}

type HeaderCellProps = {
  readonly grid: AdvancedGrid;
  readonly column: ColumnDefinition;
  readonly columnIndex: number;
  readonly features: FeatureFlags;
  readonly sort: SortState;
  readonly height: number;
  readonly frozenLeft: number | null;
};

function HeaderCellBase({
  column,
  columnIndex,
  features,
  sort,
  height,
  frozenLeft,
}: HeaderCellProps) {
  const activeSort = sort && sort.columnId === column.id ? sort : null;
  const style: CSSProperties = {
    height,
    ...(frozenLeft === null ? {} : { "--adg-freeze-left": `${frozenLeft}px` }),
  };
  const className = [
    "adg-head-cell",
    frozenLeft === null ? "" : "is-frozen-col",
    features.fixedColumnHeaders ? "is-fixed" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const sharedProps: GridColumnHeaderProps<Employee, number, AdvancedColumnId> = {
    as: "th",
    columnId: column.id,
    columnIndex,
    scope: "col",
    className,
    style,
    "data-testid": `adg-header-${column.id}`,
    ...(features.sorting
      ? {
          "aria-sort": activeSort
            ? activeSort.direction === "asc"
              ? "ascending"
              : "descending"
            : "none",
        }
      : {}),
  };
  const content = (
    <>
      <span className="adg-head-label">{columnHeaderLabel(column.id)}</span>
      {features.sorting && activeSort ? (
        <span className="adg-sort-arrow" aria-hidden="true">
          {activeSort.direction === "asc" ? "▲" : "▼"}
        </span>
      ) : null}
      {features.columnResize ? (
        <GridColumnResizeHandle
          className="adg-col-resize"
          aria-label={`Resize ${column.label} column`}
        />
      ) : null}
    </>
  );

  return features.columnSelection ? (
    <GridSelectableColumnHeader<Employee, number, AdvancedColumnId> {...sharedProps}>
      {content}
    </GridSelectableColumnHeader>
  ) : (
    <GridColumnHeader<Employee, number, AdvancedColumnId> {...sharedProps}>
      {content}
    </GridColumnHeader>
  );
}

type HeaderCellOuterProps = Omit<HeaderCellProps, "frozenLeft">;

type FrozenHeaderWrapProps = HeaderCellOuterProps & {
  readonly frozenColumnIds: readonly AdvancedColumnId[];
  readonly gutterWidth: number;
};

function PlainHeaderCell(props: HeaderCellOuterProps) {
  return <HeaderCellBase {...props} frozenLeft={null} />;
}

function FrozenHeaderCell({ frozenColumnIds, gutterWidth, ...rest }: FrozenHeaderWrapProps) {
  const left = useFrozenLeft(rest.grid, rest.column.id, frozenColumnIds, gutterWidth);

  return <HeaderCellBase {...rest} frozenLeft={left} />;
}

type RowHeaderCellProps = {
  readonly grid: AdvancedGrid;
  readonly row: Employee;
  readonly features: FeatureFlags;
};

function RowHeaderCell({ grid, row, features }: RowHeaderCellProps) {
  const label = grid.getRowHeaderLabel(row.id) ?? String(row.id);
  const resizeHandle = features.rowResize ? (
    <GridRowResizeHandle className="adg-row-resize" aria-label={`Resize row ${label}`} />
  ) : null;
  const className = [
    "adg-rowhead",
    features.fixedRowHeaders ? "is-fixed" : "",
    features.rowSelection ? "" : "is-static",
  ]
    .filter(Boolean)
    .join(" ");

  if (!features.rowSelection) {
    return (
      <th scope="row" className={className} data-testid={`adg-rowhead-${row.id}`}>
        <span className="adg-rowhead-label">{label}</span>
        {resizeHandle}
      </th>
    );
  }

  return (
    <GridRowHeader className={className} data-testid={`adg-rowhead-${row.id}`}>
      {({ label: headerLabel }) => (
        <>
          <span className="adg-rowhead-label">{headerLabel}</span>
          {resizeHandle}
        </>
      )}
    </GridRowHeader>
  );
}

type BodyRowProps = {
  readonly grid: AdvancedGrid;
  readonly row: Employee;
  readonly rowIndex: number;
  readonly features: FeatureFlags;
  readonly frozenRowIds: readonly number[];
  readonly frozenColumnIds: readonly AdvancedColumnId[];
  readonly frozenColumnBase: number;
  readonly headerHeight: number;
};

function BodyRow({
  grid,
  row,
  rowIndex,
  features,
  frozenRowIds,
  frozenColumnIds,
  frozenColumnBase,
  headerHeight,
}: BodyRowProps) {
  const { height } = useDataGridRowSize(grid, row.id);
  const frozenIndex = frozenRowIds.indexOf(row.id);
  const previousRowId = frozenIndex > 0 ? (frozenRowIds[frozenIndex - 1] ?? row.id) : row.id;
  const previous = useDataGridRowSize(grid, previousRowId);
  const frozenTop =
    frozenIndex < 0
      ? null
      : frozenRowTop(
          frozenRowIds,
          new Map([[previousRowId, previous.height]]),
          headerHeight,
          row.id,
        );
  const style: CSSProperties = {
    height,
    ...(frozenTop === null ? {} : { "--adg-freeze-top": `${frozenTop}px` }),
  };

  return (
    <GridRow<Employee, number>
      as="tr"
      rowId={row.id}
      rowIndex={rowIndex}
      className={frozenTop === null ? "adg-row" : "adg-row is-frozen-row"}
      style={style}
      data-testid={`adg-row-${row.id}`}
    >
      {features.rowHeaders ? <RowHeaderCell grid={grid} row={row} features={features} /> : null}
      {COLUMNS_IN_ORDER.map((column, index) => {
        const cellProps: DataCellProps = {
          grid,
          row,
          column,
          columnIndex: index + (features.rowHeaders ? 2 : 1),
          features,
        };

        return frozenColumnIds.includes(column.id) ? (
          <FrozenCell
            key={column.id}
            {...cellProps}
            frozenColumnIds={frozenColumnIds}
            gutterWidth={frozenColumnBase}
          />
        ) : (
          <PlainCell key={column.id} {...cellProps} />
        );
      })}
    </GridRow>
  );
}

export type AdvancedGridTableProps = {
  readonly grid: AdvancedGrid;
  readonly rows: readonly Employee[];
  readonly features: FeatureFlags;
  readonly sort: SortState;
  readonly onClipboardResult: (
    result: DataGridClipboardOperationResult<number, AdvancedColumnId>,
  ) => void;
};

/**
 * The showcase table. Everything DOM-related is application-owned: markup,
 * display renderers, sticky frozen panes, and the disabled-feature policies.
 */
export function AdvancedGridTable({
  grid,
  rows,
  features,
  sort,
  onClipboardResult,
}: AdvancedGridTableProps) {
  const headerConfig = useDataGridHeaderConfig(grid);
  const contextMenu = useDataGridContextMenu(grid);
  const gutterWidth = features.rowHeaders ? headerConfig.rowHeaderWidth : 0;
  const headerHeight = features.columnHeaders ? headerConfig.columnHeaderHeight : 0;
  // Frozen panes start after the header only while the header is actually
  // pinned; an unfixed header scrolls away with the rows.
  const frozenColumnBase = features.rowHeaders && features.fixedRowHeaders ? gutterWidth : 0;
  const frozenRowBase = features.columnHeaders && features.fixedColumnHeaders ? headerHeight : 0;
  const frozenRowIds = rows.slice(0, features.frozenRows).map((row) => row.id);
  const frozenColumnIds = COLUMN_ORDER.slice(0, features.frozenColumns);

  const cornerClassName = features.fixedColumnHeaders ? "adg-corner is-fixed" : "adg-corner";

  const handleKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLElement>) => {
      if (blocksGridKey(event, features)) {
        event.preventDefault();
      }
    },
    [features],
  );

  /**
   * When range selection is disabled the app still needs single-cell pointer
   * selection. This is the only pointer selection path in that mode: it claims
   * the event so the adapter's drag-range handler never runs.
   */
  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (event.button !== 0 || grid.getState().editing !== null) {
        return;
      }

      const target = event.target;

      if (!(target instanceof Element) || target.closest(INTERACTIVE_SELECTOR)) {
        return;
      }

      const cellElement = target.closest<HTMLElement>("[data-data-grid-cell]");
      const address = cellElement
        ? parseCellAddress({
            rowId: cellElement.dataset.rowId,
            columnId: cellElement.dataset.columnId,
          })
        : null;

      if (!cellElement || !address) {
        return;
      }

      event.preventDefault();
      grid.selectCell(address);
      cellElement.focus({ preventScroll: true });
    },
    [grid],
  );

  const blockClipboard = useCallback((event: ReactClipboardEvent<HTMLElement>) => {
    event.preventDefault();
  }, []);

  return (
    <div className="adg-scroll adg-excel-scroll">
      <Grid
        grid={grid}
        as="table"
        {...contextMenu.contextMenuProps}
        className="adg-table adg-excel"
        aria-label="Advanced employee grid"
        data-testid="adg-table"
        rowCount={rows.length + (features.columnHeaders ? 1 : 0)}
        columnCount={COLUMN_ORDER.length + (features.rowHeaders ? 1 : 0)}
        onClipboardResult={onClipboardResult}
        onKeyDown={handleKeyDown}
        {...(features.rangeSelection ? {} : { onPointerDown: handlePointerDown })}
        {...(features.copy ? {} : { onCopy: blockClipboard })}
        {...(features.cut ? {} : { onCut: blockClipboard })}
        {...(features.paste ? {} : { onPaste: blockClipboard })}
      >
        <colgroup>
          {features.rowHeaders ? <col style={{ width: gutterWidth }} /> : null}
          {COLUMN_ORDER.map((columnId) => (
            <ColumnWidth key={columnId} grid={grid} columnId={columnId} />
          ))}
        </colgroup>
        {features.columnHeaders ? (
          <GridHeader as="thead" className="adg-head">
            <GridHeaderRow as="tr" rowIndex={1}>
              {features.rowHeaders ? (
                features.cornerHeader && features.rowSelection ? (
                  <GridCornerHeader
                    className={cornerClassName}
                    aria-label="Select the entire grid"
                    data-testid="adg-corner-select-all"
                    style={{ width: gutterWidth, height: headerHeight }}
                  />
                ) : (
                  <th
                    scope="col"
                    className={`${cornerClassName} is-static`}
                    style={{ width: gutterWidth, height: headerHeight }}
                  />
                )
              ) : null}
              {COLUMNS_IN_ORDER.map((column, index) => {
                const headerProps: HeaderCellOuterProps = {
                  grid,
                  column,
                  columnIndex: index + (features.rowHeaders ? 2 : 1),
                  features,
                  sort,
                  height: headerHeight,
                };

                return frozenColumnIds.includes(column.id) ? (
                  <FrozenHeaderCell
                    key={column.id}
                    {...headerProps}
                    frozenColumnIds={frozenColumnIds}
                    gutterWidth={frozenColumnBase}
                  />
                ) : (
                  <PlainHeaderCell key={column.id} {...headerProps} />
                );
              })}
            </GridHeaderRow>
          </GridHeader>
        ) : null}
        <GridBody as="tbody">
          {rows.length === 0 ? (
            <tr className="adg-empty-row">
              <td
                className="adg-empty-cell"
                colSpan={COLUMN_ORDER.length + (features.rowHeaders ? 1 : 0)}
              >
                <div className="adg-empty-state">
                  <strong>No employees match this view.</strong>
                  <span>Clear the search or remove a filter to see rows again.</span>
                </div>
              </td>
            </tr>
          ) : (
            rows.map((row, index) => (
              <BodyRow
                key={row.id}
                grid={grid}
                row={row}
                rowIndex={index + (features.columnHeaders ? 2 : 1)}
                features={features}
                frozenRowIds={frozenRowIds}
                frozenColumnIds={frozenColumnIds}
                frozenColumnBase={frozenColumnBase}
                headerHeight={frozenRowBase}
              />
            ))
          )}
        </GridBody>
      </Grid>
      <AdvancedContextMenu controller={contextMenu} />
    </div>
  );
}
