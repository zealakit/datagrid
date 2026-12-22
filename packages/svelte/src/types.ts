import type { DataGridColumn } from "@zealakit/datagrid-dom/types/index";

export type SvelteDataGridColumn<
  TRow = unknown,
  TRowId = unknown,
  TColumnId = string,
> = DataGridColumn<TRow, TRowId, TColumnId> & {
  readonly header?: string;
  readonly editable?: boolean;
};
