export type DataGridLayoutJson =
  | string
  | number
  | boolean
  | null
  | readonly DataGridLayoutJson[]
  | { readonly [key: string]: DataGridLayoutJson };

/** JSON-safe, version-tagged snapshot of the user's layout. IDs are serialized (`String` by default). */
export type DataGridLayoutState = {
  readonly version: 1;
  readonly columnView?: {
    readonly order: readonly string[];
    readonly hidden: readonly string[];
    readonly pinned: { readonly left: readonly string[]; readonly right: readonly string[] };
  };
  readonly columnWidths?: Readonly<Record<string, number>>;
  readonly rowHeights?: Readonly<Record<string, number>>;
  readonly sorting?: readonly { readonly columnId: string; readonly direction: "asc" | "desc" }[];
  readonly filters?: {
    readonly columns: readonly { readonly columnId: string; readonly value: DataGridLayoutJson }[];
    readonly global?: DataGridLayoutJson;
  };
  readonly grouping?: readonly string[];
  /** Expanded tree rows, or `"all"`. */
  readonly expanded?: readonly string[] | "all";
  readonly pagination?: { readonly pageSize: number };
};

export type DataGridLayoutSection =
  | "columns"
  | "widths"
  | "rowHeights"
  | "sorting"
  | "filters"
  | "grouping"
  | "expanded"
  | "pagination";

export type DataGridLayoutOptions = {
  /** Sections to read/apply. Defaults to everything except `rowHeights`. */
  readonly include?: readonly DataGridLayoutSection[];
  /** Turns an ID into its stored text. Defaults to `String`. */
  readonly serializeId?: (id: unknown) => string;
  /**
   * Maps stored row text back to a row ID (rows are only known by the displayed IDs otherwise, so
   * collapsed tree children need this). Return `undefined` to drop the entry.
   */
  readonly parseRowId?: (text: string) => unknown;
};

export type DataGridLayoutIssue = { readonly path: string; readonly message: string };

export type DataGridSetLayoutResult =
  | {
      readonly status: "applied" | "unchanged";
      /** Entries that referenced unknown columns/rows or missing modules (`section:id`). */
      readonly dropped: readonly string[];
      readonly issues: readonly DataGridLayoutIssue[];
    }
  | { readonly status: "invalid"; readonly issues: readonly DataGridLayoutIssue[] };

export type DataGridExportScope = "all" | "visible" | "selection";

export type DataGridExportOptions<TColumnId = string> = {
  /**
   * `"all"`: every displayed row and every column (hidden ones too); `"visible"`: every displayed row,
   * displayed columns only; `"selection"`: the selected range or cell. Rows are the grid's current rows
   * (filtered/sorted/paged); group and placeholder rows are skipped.
   */
  readonly scope?: DataGridExportScope;
  readonly columns?: readonly TColumnId[];
  /** Header text per column (the grid has no labels of its own). Defaults to `String(id)`. */
  readonly getHeader?: (columnId: TColumnId) => string;
  /** Include the header row in CSV output. Defaults to `true`. */
  readonly headers?: boolean;
};

export type DataGridExportMatrix<TRowId, TColumnId> = {
  readonly columnIds: readonly TColumnId[];
  readonly rowIds: readonly TRowId[];
  readonly headers: readonly string[];
  /** Typed values as displayed (accessor results), for SheetJS/ExcelJS. */
  readonly rows: readonly (readonly unknown[])[];
  readonly columnWidths: readonly number[];
};

export type DataGridCsvExportOptions<TColumnId = string> = DataGridExportOptions<TColumnId> & {
  readonly delimiter?: "," | ";" | "\t" | "|";
  /** Prefix a UTF-8 BOM so Excel opens the file as UTF-8. Defaults to `false`. */
  readonly bom?: boolean;
  /** Defaults to `"prefix-quote"`. */
  readonly formulaGuard?: "off" | "prefix-quote" | "strip";
};

export type DataGridCsvChunkOptions<TColumnId = string> = DataGridCsvExportOptions<TColumnId> & {
  /** Rows per yielded chunk. Defaults to 1000. */
  readonly chunkSize?: number;
};

export type DataGridCsvImportOptions<TRowId, TColumnId> = {
  readonly delimiter?: "," | ";" | "\t" | "|" | "auto";
  /** Skip the first record. Defaults to `false`. */
  readonly hasHeader?: boolean;
  /** Where the first cell lands. Defaults to the active/selected cell. */
  readonly target?: { readonly rowId: TRowId; readonly columnId: TColumnId };
};

export type DataGridPrintModel<TColumnId> = {
  /** Header rows, outermost group first; the last row is the column labels. */
  readonly headerRows: readonly (readonly {
    readonly label: string;
    readonly colSpan: number;
  }[])[];
  readonly columnIds: readonly TColumnId[];
  readonly rows: readonly (readonly string[])[];
};
