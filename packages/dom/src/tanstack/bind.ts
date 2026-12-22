import { createDataGrid } from "../grid/create-data-grid.js";
import type {
  DataGrid,
  DataGridCellValue,
  DataGridColumn,
  DataGridOptions,
} from "../types/index.js";

/** The slice of a TanStack Table instance the interop reads. No `@tanstack/*` dependency is needed. */
export type TanStackTableLike<TData> = {
  getRowModel(): { readonly rows: readonly { readonly id: string; readonly original: TData }[] };
  getVisibleLeafColumns(): readonly {
    readonly id: string;
    readonly accessorFn?: (original: TData, index: number) => unknown;
  }[];
};

export type TanStackGridOptions<TData> = Omit<
  DataGridOptions<TData, string, string>,
  "rows" | "columns" | "getRowId" | "dataSource" | "modules" | "rowModel"
> & {
  /** Reads a cell when a column has no `accessorFn`. Defaults to `original[columnId]`. */
  readonly getValue?: (original: TData, columnId: string) => DataGridCellValue;
  /** Column extras (editors, clipboard codecs) by column ID. */
  readonly columns?: Readonly<Record<string, Partial<DataGridColumn<TData, string, string>>>>;
};

export type TanStackGridBinding<TData> = {
  readonly grid: DataGrid<TData, string, string>;
  /**
   * Pushes the table's current row model and visible columns into the grid (`updateView`). Call it
   * after every TanStack state change (sorting, filtering, grouping, paging, column visibility/order).
   */
  sync(): void;
  dispose(): void;
};

/**
 * Creates a grid whose rows and columns follow a TanStack Table. TanStack owns the row model (sort, filter,
 * group, paginate) and the column definitions; the grid adds editing, range selection, clipboard, history
 * and keyboard/focus. Pick one row model: do not install the grid's sorting/filtering/grouping/pagination
 * modules next to TanStack's. Row IDs are TanStack row IDs; selection and edits survive `sync()` by ID.
 */
export function fromTanStackTable<TData extends object>(
  table: TanStackTableLike<TData>,
  options: TanStackGridOptions<TData> = {},
): TanStackGridBinding<TData> {
  const { getValue, columns: extras, ...rest } = options;
  let currentIds: string[] = [];
  let columnKey = "";

  const rowsOf = (): TData[] => {
    const modelRows = table.getRowModel().rows;
    currentIds = modelRows.map((row) => row.id);

    return modelRows.map((row) => row.original);
  };
  const columnsOf = (): DataGridColumn<TData, string, string>[] =>
    table.getVisibleLeafColumns().map((column) => {
      const extra = extras && Object.hasOwn(extras, column.id) ? extras[column.id] : undefined;

      return {
        getValue: (original: TData) =>
          (column.accessorFn
            ? column.accessorFn(original, 0)
            : getValue
              ? getValue(original, column.id)
              : Object.hasOwn(original, column.id)
                ? (original as Record<string, unknown>)[column.id]
                : undefined) as DataGridCellValue,
        ...extra,
        id: column.id,
      };
    });

  const initialColumns = columnsOf();

  columnKey = initialColumns.map((column) => column.id).join("\u0000");

  const grid = createDataGrid<TData, string, string>({
    ...(rest as object),
    rows: rowsOf(),
    columns: initialColumns,
    getRowId: (_row, index) => currentIds[index] as string,
  } as DataGridOptions<TData, string, string>);

  return {
    grid,
    sync() {
      const columns = columnsOf();
      const key = columns.map((column) => column.id).join("\u0000");

      if (key !== columnKey) {
        columnKey = key;
        grid.updateView({ rows: rowsOf(), columns });
      } else {
        grid.updateView({ rows: rowsOf() });
      }
    },
    dispose() {
      grid.dispose();
    },
  };
}
