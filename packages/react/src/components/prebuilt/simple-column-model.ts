import type { DataGridColumn } from "../../types/index.js";
import type { DataGridResolvedColumn } from "./simple-types.js";

export type SimpleColumnModel<TRow, TRowId> = {
  readonly coreColumns: readonly DataGridColumn<TRow, TRowId, string>[];
  readonly columns: readonly DataGridResolvedColumn<TRow, unknown, string>[];
  readonly byId: ReadonlyMap<string, DataGridResolvedColumn<TRow, unknown, string>>;
  readonly columnWidths: ReadonlyMap<string, number>;
  readonly hasEditableColumns: boolean;
};
