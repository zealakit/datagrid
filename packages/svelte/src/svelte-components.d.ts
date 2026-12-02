declare module "./components/Grid.svelte" {
  import type { Component, Snippet } from "svelte";
  import type { DataGrid, DataGridKeyboardOptions } from "@zealakit/datagrid-dom/types/index";

  export type GridProps = {
    // oxlint-disable-next-line typescript/no-explicit-any -- generic over application row/id types
    readonly instance: DataGrid<any, any, any>;
    readonly as?: string;
    readonly rowCount?: number;
    readonly columnCount?: number;
    readonly keyboardOptions?: DataGridKeyboardOptions<never, never>;
    readonly children?: Snippet;
    readonly [key: string]: unknown;
  };

  const Grid: Component<GridProps>;
  export default Grid;
}

declare module "./components/DataGrid.svelte" {
  import type { Component, Snippet } from "svelte";
  import type { DataGridMessages } from "@zealakit/datagrid-dom/shared/messages";
  import type {
    DataGrid as DataGridInstance,
    DataGridCellChange,
    DataGridColumn,
  } from "@zealakit/datagrid-dom/types/index";

  export type SvelteDataGridColumn<
    TRow = unknown,
    TRowId = unknown,
    TColumnId = string,
  > = DataGridColumn<TRow, TRowId, TColumnId> & {
    readonly header?: string;
    readonly editable?: boolean;
  };

  export type DataGridProps = {
    // oxlint-disable-next-line typescript/no-explicit-any -- generic over application row/id types
    readonly instance?: DataGridInstance<any, any, any>;
    readonly rows?: readonly unknown[];
    readonly columns?: readonly SvelteDataGridColumn<unknown, unknown, unknown>[];
    readonly getRowId?: (row: unknown) => unknown;
    readonly onCellChange?: (change: DataGridCellChange<unknown, unknown, unknown>) => void;
    readonly ariaLabel?: string;
    readonly messages?: Partial<DataGridMessages>;
    readonly virtualize?: boolean;
    readonly rowHeight?: number;
    readonly overscan?: number;
    readonly maxHeight?: number | string;
    readonly cell?: Snippet<
      [
        {
          readonly row: unknown;
          readonly column: SvelteDataGridColumn<unknown, unknown, unknown>;
          readonly value: unknown;
        },
      ]
    >;
    readonly header?: Snippet<
      [{ readonly column: SvelteDataGridColumn<unknown, unknown, unknown> }]
    >;
  };

  const DataGrid: Component<DataGridProps>;
  export default DataGrid;
}

declare module "*.svelte" {
  import type { Component } from "svelte";
  const component: Component<Record<string, unknown>>;
  export default component;
}
