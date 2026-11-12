import { CellContent } from "./cell-renderers";
import {
  COLUMN_DEFINITIONS,
  COLUMN_ORDER,
  columnHeaderLabel,
  DEPARTMENTS,
  EMPLOYMENT_STATUSES,
  ROLES,
  type EmployeeColumnId,
  type EmployeeColumnValidator,
  type Employee,
} from "./model";
import { BooleanCellEditor, SelectCellEditor } from "./editors/choice-editors";
import {
  AntdNameEditor,
  MuiDepartmentEditor,
  ShadcnEmailEditor,
} from "./editors/ecosystem-editors";
import { MultiSelectCellEditor } from "./editors/multi-select-editor";
import { DateCellEditor, NumberCellEditor } from "./editors/text-editors";
import type { DataGridCellCustomProps, DataGridColumns } from "@zealakit/datagrid-react";

function alignClass(columnId: EmployeeColumnId): string {
  const align = COLUMN_DEFINITIONS[columnId].align;

  return align === "right" ? "is-align-right" : align === "center" ? "is-align-center" : "";
}

function cellProps(columnId: EmployeeColumnId) {
  return ({ row }: { readonly row: Employee }): DataGridCellCustomProps => ({
    className: `adg-cell ${alignClass(columnId)}`.trim(),
    "data-testid": `adg-cell-${row.id}-${columnId}`,
  });
}

function headerProps(columnId: EmployeeColumnId) {
  return {
    className: "adg-head-cell",
    "data-testid": `adg-header-${columnId}`,
  };
}

/**
 * Builds the Prebuilt column configuration.
 *
 * This module only maps the demo model onto the published `DataGrid` column
 * contract: accessors, display renderers, editors, validation, and sizing.
 * Selection, editing, clipboard, history, and resizing stay inside the
 * Prebuilt component and its existing Core engine.
 */
export function createPrebuiltColumns(
  validateValue: EmployeeColumnValidator,
): DataGridColumns<Employee> {
  const definitions = COLUMN_ORDER.map((columnId) => {
    const definition = COLUMN_DEFINITIONS[columnId];
    const base = {
      id: columnId,
      header: columnHeaderLabel(columnId),
      width: definition.width,
      minWidth: definition.minWidth,
      maxWidth: definition.maxWidth,
      cell: ({ row }: { readonly row: Employee }) => <CellContent row={row} columnId={columnId} />,
      cellProps: cellProps(columnId),
      headerProps: headerProps(columnId),
    };

    return { definition, base };
  });

  const byId = new Map(definitions.map(({ definition, base }) => [definition.id, base]));

  function column(columnId: EmployeeColumnId): (typeof definitions)[number]["base"] {
    const base = byId.get(columnId);

    if (!base) {
      throw new Error(`Missing column definition for '${columnId}'.`);
    }

    return base;
  }

  return [
    {
      ...column("name"),
      accessorKey: "name",
      type: "text",
      editable: true,
      editor: AntdNameEditor,
      validate: ({ value }) => validateValue("name", value),
    },
    {
      ...column("age"),
      accessorKey: "age",
      type: "number",
      editable: true,
      editor: NumberCellEditor,
      validate: ({ value }) => validateValue("age", value),
    },
    {
      ...column("email"),
      accessorKey: "email",
      type: "text",
      editable: true,
      editor: ShadcnEmailEditor,
      validate: ({ value }) => validateValue("email", value),
    },
    {
      ...column("role"),
      accessorKey: "role",
      type: "select",
      options: ROLES,
      editable: true,
      editor: SelectCellEditor,
      validate: ({ value }) => validateValue("role", value),
    },
    {
      ...column("skills"),
      accessorKey: "skills",
      type: "custom",
      editable: true,
      editor: MultiSelectCellEditor,
      validate: ({ value }) => validateValue("skills", value),
      clipboardCodec: {
        serialize: (value) => (Array.isArray(value) ? value.join(", ") : ""),
        parse: (text) =>
          text
            .split(",")
            .map((entry) => entry.trim())
            .filter((entry) => entry.length > 0),
      },
    },
    {
      ...column("department"),
      accessorKey: "department",
      type: "select",
      options: DEPARTMENTS,
      editable: true,
      editor: MuiDepartmentEditor,
      validate: ({ value }) => validateValue("department", value),
    },
    {
      ...column("status"),
      accessorKey: "status",
      type: "select",
      options: EMPLOYMENT_STATUSES,
      editable: true,
      editor: SelectCellEditor,
      validate: ({ value }) => validateValue("status", value),
    },
    {
      ...column("joinDate"),
      accessorKey: "joinDate",
      type: "date",
      editable: true,
      editor: DateCellEditor,
      validate: ({ value }) => validateValue("joinDate", value),
    },
    {
      ...column("salary"),
      accessorKey: "salary",
      type: "number",
      editable: true,
      editor: NumberCellEditor,
      validate: ({ value }) => validateValue("salary", value),
    },
    {
      ...column("active"),
      accessorKey: "active",
      type: "boolean",
      editable: true,
      editor: BooleanCellEditor,
      validate: ({ value }) => validateValue("active", value),
    },
  ] satisfies DataGridColumns<Employee>;
}
