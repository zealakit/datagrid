import type { ReactElement } from "react";
import type { DataGrid as DataGridInstance } from "../../types";
import { ExternalDataGrid } from "./external-data-grid";
import { ManagedDataGrid } from "./managed-data-grid";
import type { DataGridExternalProps, DataGridProps } from "./simple-types";

/**
 * The existing adapter-owned grid instance type, re-exported from the
 * component module so the public `DataGrid` name remains both a value and a
 * type.
 */
export type DataGrid<TRow, TRowId, TColumnId = string> = DataGridInstance<TRow, TRowId, TColumnId>;

/**
 * Ready-to-use DataGrid. It either manages one instance from `rows`/`columns`
 * or renders an application-owned instance supplied through `instance`; it
 * never does both.
 */
export function DataGrid<TRow, TRowId>(
  props: DataGridProps<TRow, TRowId> | DataGridExternalProps<TRow, TRowId>,
): ReactElement {
  if (props.instance !== undefined || props.grid !== undefined) {
    const candidate = props as Record<string, unknown>;

    for (const managedProp of [
      "rows",
      "columns",
      "getRowId",
      "onCellChange",
      "onCellsChange",
      "defaultActiveCell",
      "editable",
      "clipboard",
      "history",
    ]) {
      if (candidate[managedProp] !== undefined) {
        throw new Error(
          "DataGrid accepts either an external `instance` or managed `rows`/`columns`/`getRowId` props, not both.",
        );
      }
    }

    return <ExternalDataGrid {...(props as DataGridExternalProps<TRow, TRowId>)} />;
  }

  return <ManagedDataGrid {...(props as DataGridProps<TRow, TRowId>)} />;
}
