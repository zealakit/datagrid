/**
 * Every user-facing string that Prebuilt Components render. Hooks & Functions and Base
 * Components never ship strings; Prebuilt resolves this tree (English defaults) and any
 * `messages` override you pass. Functions receive the dynamic part (a column label, a page).
 */
export type DataGridMessages = {
  /** Empty states. */
  readonly noRows: string;
  readonly noColumns: string;
  /** Row selection, detail, groups, reorder. */
  readonly selectRow: string;
  readonly selectAllRows: string;
  readonly expandRow: string;
  readonly collapseRow: string;
  readonly expandGroup: string;
  readonly collapseGroup: string;
  readonly dragToReorder: string;
  /** Pager. */
  readonly previousPage: string;
  readonly nextPage: string;
  readonly pageStatus: (pageNumber: number, pageCount: number) => string;
  /** Filtering. */
  readonly filterRows: string;
  readonly filterColumn: (columnLabel: string) => string;
  /** Header and handles. */
  readonly selectEntireGrid: string;
  readonly resizeColumn: (columnLabel: string) => string;
  readonly resizeRow: (rowLabel: string) => string;
  /** Editors. */
  readonly editCell: (columnLabel: string) => string;
  readonly yes: string;
  readonly no: string;
  /** Context menu surface and built-in actions. */
  readonly cellActions: string;
  readonly copy: string;
  readonly paste: string;
  readonly cut: string;
  readonly clearContents: string;
  readonly selectAll: string;
  readonly exportCsv: string;
  /** Built-in validation errors. */
  readonly enterText: string;
  readonly enterNumber: string;
  readonly enterDate: string;
  readonly selectOption: string;
  readonly selectBoolean: string;
  readonly invalidValue: string;
  readonly unknownColumn: (columnId: string) => string;
};
