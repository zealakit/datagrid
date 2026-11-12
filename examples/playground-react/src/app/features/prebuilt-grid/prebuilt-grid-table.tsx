import { useMemo } from "react";
import type { ReactElement } from "react";
import { DataGrid } from "@zealakit/datagrid-react";
import type {
  DataGrid as DataGridInstance,
  DataGridCellChange,
  DataGridFeatures,
} from "@zealakit/datagrid-react";
import type { EmployeeColumnValidator, Employee } from "./model";
import type { FeatureFlags } from "./layout";
import { createPrebuiltColumns } from "./prebuilt-columns";

export type PrebuiltGridTableProps = {
  readonly rows: readonly Employee[];
  readonly features: FeatureFlags;
  readonly validateValue: EmployeeColumnValidator;
  readonly onCellChange: (change: DataGridCellChange<Employee, number, string>) => void;
  readonly onCellsChange: (
    changes: readonly DataGridCellChange<Employee, number, string>[],
  ) => void;
  readonly onGridReady: (grid: DataGridInstance<Employee, number, string>) => void;
};

/**
 * The Prebuilt DataGrid example's table.
 *
 * Everything visible here is produced by `DataGrid`: grid semantics, headers,
 * selection, editing, clipboard, history, resizing, and the editor slot. The
 * playground only supplies columns, application data, and callbacks.
 */
export function PrebuiltGridTable({
  rows,
  features,
  validateValue,
  onCellChange,
  onCellsChange,
  onGridReady,
}: PrebuiltGridTableProps): ReactElement {
  const columns = useMemo(() => createPrebuiltColumns(validateValue), [validateValue]);
  const gridFeatures = useMemo<DataGridFeatures>(
    () => ({
      selection: features.rangeSelection ? "range" : "cell",
      editing: features.editing,
      clipboard: { copy: features.copy, cut: features.cut, paste: features.paste },
      history: features.history ? { limit: 100 } : false,
      columnResizing: features.columnResize,
      rowResizing: features.rowResize,
      rowHeaders: features.rowHeaders,
    }),
    [
      features.columnResize,
      features.copy,
      features.cut,
      features.editing,
      features.history,
      features.paste,
      features.rangeSelection,
      features.rowHeaders,
      features.rowResize,
    ],
  );

  return (
    <div className="adg-scroll">
      <DataGrid
        className="adg-table"
        rows={rows}
        columns={columns}
        getRowId={(row) => row.id}
        features={gridFeatures}
        onCellChange={onCellChange}
        onCellsChange={onCellsChange}
        onGridReady={onGridReady}
        defaultActiveCell="first"
        rowProps={({ row }) => ({
          className: "adg-row",
          "data-testid": `adg-row-${row.id}`,
        })}
        getRowHeader={({ rowId, label, selected }) => (
          <span
            className={["adg-rowhead-label", selected ? "is-selected" : ""]
              .filter(Boolean)
              .join(" ")}
            data-testid={`adg-rowhead-${rowId}`}
          >
            {label ?? String(rowId)}
          </span>
        )}
        emptyState={<span>No employees match this view.</span>}
        aria-label="Prebuilt employee grid"
        data-testid="adg-table"
      />
    </div>
  );
}
