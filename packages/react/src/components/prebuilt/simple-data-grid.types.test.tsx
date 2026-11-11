import { describe, expect, expectTypeOf, it } from "vitest";
import { createDataGrid, DataGrid } from "../../index";
import type {
  DataGridCellCustomProps,
  DataGridColumnEditorProps,
  DataGridColumnValidationContext,
  DataGridColumns,
  DataGridExternalProps,
  DataGridFeatures,
  DataGridHeaderCustomProps,
  DataGridProps,
  DataGridRowCustomProps,
} from "../../index";
import type { DataGrid as DataGridInstance } from "../../types";

type User = {
  id: number;
  name: string;
  age: number;
  status: "Active" | "Inactive";
  birthday: string;
};

const users: readonly User[] = [
  { id: 1, name: "Ada", age: 36, status: "Active", birthday: "1989-12-10" },
  { id: 2, name: "Grace", age: 44, status: "Inactive", birthday: "1906-12-09" },
];

const columns = [
  {
    id: "name",
    header: "Name",
    accessorKey: "name",
    type: "text",
    cell: ({ value, row }) => {
      expectTypeOf(value).toEqualTypeOf<string>();
      expectTypeOf(row).toEqualTypeOf<User>();
      return value;
    },
  },
  {
    id: "age",
    header: "Age",
    accessorKey: "age",
    type: "number",
    cell: ({ value }) => {
      expectTypeOf(value).toEqualTypeOf<number>();
      return value;
    },
  },
  {
    id: "status",
    header: "Status",
    accessorKey: "status",
    type: "select",
    options: ["Active", "Inactive"] as const,
    cell: ({ value }) => {
      expectTypeOf(value).toEqualTypeOf<"Active" | "Inactive">();
      return value;
    },
  },
  {
    id: "birthday",
    header: "Birthday",
    accessorKey: "birthday",
    type: "date",
    cell: ({ value }) => {
      expectTypeOf(value).toEqualTypeOf<string>();
      return value;
    },
  },
] satisfies DataGridColumns<User>;

// @ts-expect-error - accessorKey must exist on the row type
const invalidColumns = [{ id: "missing", accessorKey: "missing" }] satisfies DataGridColumns<User>;

const invalidNumberColumn = [
  // @ts-expect-error - a number column requires a numeric accessor value
  { id: "name", accessorKey: "name", type: "number" },
] satisfies DataGridColumns<User>;

const invalidDateColumn = [
  // @ts-expect-error - a date column uses the ISO string contract
  { id: "age", accessorKey: "age", type: "date" },
] satisfies DataGridColumns<User>;

void invalidColumns;
void invalidNumberColumn;
void invalidDateColumn;

type TypedEditorProps = DataGridColumnEditorProps<User, number>;

function ScoreEditor(props: TypedEditorProps): null {
  expectTypeOf(props.value).toEqualTypeOf<number>();
  expectTypeOf(props.initialValue).toEqualTypeOf<number>();
  expectTypeOf(props.setValue).parameter(0).toEqualTypeOf<number>();
  expectTypeOf(props.row).toEqualTypeOf<User>();
  return null;
}

const editorColumns = [
  {
    id: "age",
    header: "Age",
    accessorKey: "age",
    type: "number",
    editable: true,
    editor: ScoreEditor,
    validate: (context: DataGridColumnValidationContext<User, number>) => {
      expectTypeOf(context.value).toEqualTypeOf<number | null>();
      expectTypeOf(context.row).toEqualTypeOf<User>();
      return context.value !== null && context.value >= 18 ? true : "Too young.";
    },
  },
] satisfies DataGridColumns<User>;

describe("Simple DataGrid type surface", () => {
  it("infers row, row id, and accessor value types", () => {
    const props = {
      rows: users,
      columns,
      getRowId: (row: User) => row.id,
      onGridReady: (grid: DataGridInstance<User, number, string>) => {
        expectTypeOf(grid).toEqualTypeOf<DataGridInstance<User, number, string>>();
      },
    } satisfies DataGridProps<User, number>;

    expectTypeOf(props.getRowId).parameter(0).toEqualTypeOf<User>();
    expectTypeOf(props.getRowId).returns.toEqualTypeOf<number>();
    expect(columns).toHaveLength(4);

    const element = (
      <DataGrid
        rows={users}
        columns={columns}
        getRowId={(row) => {
          expectTypeOf(row).toEqualTypeOf<User>();
          return row.id;
        }}
      />
    );

    expect(element).toBeTruthy();
  });

  it("types custom editors, validation, and the cell-change callback", () => {
    const element = (
      <DataGrid
        rows={users}
        columns={editorColumns}
        getRowId={(row) => row.id}
        onCellChange={(change) => {
          expectTypeOf(change.cell.rowId).toEqualTypeOf<number>();
          expectTypeOf(change.cell.columnId).toEqualTypeOf<string>();
          expectTypeOf(change.value).toBeUnknown();
        }}
      />
    );

    expect(element).toBeTruthy();
  });

  it("types feature configuration and batch callbacks", () => {
    const features = {
      selection: "range",
      editing: true,
      clipboard: { copy: true, cut: false },
      history: { limit: 10 },
      columnResizing: true,
      rowResizing: false,
      rowHeaders: true,
    } satisfies DataGridFeatures;

    const element = (
      <DataGrid
        rows={users}
        columns={columns}
        getRowId={(row) => row.id}
        features={features}
        onCellsChange={(changes) => {
          expectTypeOf(changes[0]?.cell.rowId).toEqualTypeOf<number | undefined>();
          expectTypeOf(changes[0]?.value).toBeUnknown();
        }}
      />
    );

    expect(element).toBeTruthy();
  });

  it("rejects overriding grid-managed table behavior props", () => {
    const invalidRole = {
      rows: users,
      columns,
      getRowId: (row: User) => row.id,
      // @ts-expect-error - the grid owns its role
      role: "table",
    } satisfies DataGridProps<User, number>;
    const invalidCounts = {
      rows: users,
      columns,
      getRowId: (row: User) => row.id,
      // @ts-expect-error - the grid owns row/column counts
      "aria-rowcount": 99,
    } satisfies DataGridProps<User, number>;
    const invalidTabIndex = {
      rows: users,
      columns,
      getRowId: (row: User) => row.id,
      // @ts-expect-error - the grid owns the roving tab stop
      tabIndex: 2,
    } satisfies DataGridProps<User, number>;

    void invalidRole;
    void invalidCounts;
    void invalidTabIndex;
  });

  it("rejects invalid feature options", () => {
    // @ts-expect-error - selection must be false, "cell", or "range"
    const invalidSelection: DataGridFeatures = { selection: "all" };
    // @ts-expect-error - clipboard flags are booleans
    const invalidClipboard: DataGridFeatures = { clipboard: { copy: "yes" } };

    void invalidSelection;
    void invalidClipboard;
  });

  it("types customization contexts and rejects grid-managed overrides", () => {
    const customizationColumns = [
      {
        id: "name",
        accessorKey: "name",
        type: "text",
        header: ({ column, columnIndex }) => {
          expectTypeOf(column.id).toEqualTypeOf<string>();
          expectTypeOf(columnIndex).toEqualTypeOf<number>();
          return columnIndex > 0 ? "Name" : "";
        },
        headerProps: ({ columnIndex }) => ({
          ...(columnIndex > 0 ? { className: "custom-header" } : {}),
          "data-index": columnIndex,
          "aria-label": "Custom name header",
        }),
        cellProps: ({ row, value, active, selected, editing, editable, column }) => {
          expectTypeOf(row).toEqualTypeOf<User>();
          expectTypeOf(value).toEqualTypeOf<string>();
          expectTypeOf(active).toEqualTypeOf<boolean>();
          expectTypeOf(selected).toEqualTypeOf<boolean>();
          expectTypeOf(editing).toEqualTypeOf<boolean>();
          expectTypeOf(editable).toEqualTypeOf<boolean>();
          expectTypeOf(column.id).toEqualTypeOf<string>();
          return {
            ...(selected ? { className: "selected" } : {}),
            "data-name": value,
            "aria-label": `Name ${row.name}`,
            "aria-describedby": "custom-description",
          };
        },
      },
    ] satisfies DataGridColumns<User>;

    const props = {
      rows: users,
      columns: customizationColumns,
      getRowId: (row: User) => row.id,
      rowProps: ({ row, rowId, rowIndex }) => {
        expectTypeOf(row).toEqualTypeOf<User>();
        expectTypeOf(rowId).toEqualTypeOf<number>();
        expectTypeOf(rowIndex).toEqualTypeOf<number>();
        return {
          className: `row-${rowIndex}`,
          "data-owner": row.name,
          "aria-label": `Row ${row.name}`,
        };
      },
      getRowHeader: ({ row, rowId, rowIndex, label, selected }) => {
        expectTypeOf(row).toEqualTypeOf<User>();
        expectTypeOf(rowId).toEqualTypeOf<number>();
        expectTypeOf(rowIndex).toEqualTypeOf<number>();
        expectTypeOf(label).toEqualTypeOf<string | null>();
        expectTypeOf(selected).toEqualTypeOf<boolean>();
        return row.name;
      },
    } satisfies DataGridProps<User, number>;

    const element = (
      <DataGrid
        rows={props.rows}
        columns={props.columns}
        getRowId={props.getRowId}
        rowProps={props.rowProps}
        getRowHeader={props.getRowHeader}
      />
    );

    expect(element).toBeTruthy();

    // @ts-expect-error - role is grid-managed
    const invalidCellRole: DataGridCellCustomProps = { role: "presentation" };
    // @ts-expect-error - tabIndex is grid-managed
    const invalidCellTabIndex: DataGridCellCustomProps = { tabIndex: 2 };
    // @ts-expect-error - header event handlers are grid-managed
    const invalidHeaderHandler: DataGridHeaderCustomProps = { onPointerDown: () => undefined };
    // @ts-expect-error - role is grid-managed
    const invalidRowRole: DataGridRowCustomProps = { role: "row" };

    void invalidCellRole;
    void invalidCellTabIndex;
    void invalidHeaderHandler;
    void invalidRowRole;
  });

  it("keeps the underlying instance type identical to the Advanced API", () => {
    const onGridReady = (grid: DataGridInstance<User, number, string>): void => {
      expectTypeOf(grid.getState()).not.toBeAny();
    };

    const props = {
      rows: users,
      columns,
      getRowId: (row: User) => row.id,
      onGridReady,
    } satisfies DataGridProps<User, number>;

    expect(props.onGridReady).toBe(onGridReady);
  });

  it("types the external-instance variant separately from managed props", () => {
    const grid = createDataGrid<User, number, string>({
      rows: users,
      columns: [
        { id: "name", getValue: (row) => row.name },
        { id: "age", getValue: (row) => row.age },
      ],
      getRowId: (row) => row.id,
    });

    const externalProps = {
      instance: grid,
      features: { columnResizing: true, rowHeaders: true },
      onGridReady: (instance: typeof grid) => {
        expectTypeOf(instance).toEqualTypeOf<DataGridInstance<User, number, string>>();
      },
    } satisfies DataGridExternalProps<User, number>;

    const element = <DataGrid {...externalProps} />;

    expect(element).toBeTruthy();

    const legacyExternalProps = { grid } satisfies DataGridExternalProps<User, number>;
    const bothModes = {
      instance: grid,
      // @ts-expect-error - managed rows cannot be combined with an external instance
      rows: users,
      // @ts-expect-error - external mode uses the instance's getRowId
      getRowId: (row: User) => row.id,
    } satisfies DataGridExternalProps<User, number>;
    const externalWriters = {
      instance: grid,
      // @ts-expect-error - external mode uses the instance's capability config
      onCellChange: () => undefined,
    } satisfies DataGridExternalProps<User, number>;
    const externalColumns = {
      instance: grid,
      // @ts-expect-error - external mode renders the instance's columns
      columns,
    } satisfies DataGridExternalProps<User, number>;
    const bothInstanceSources = {
      instance: grid,
      grid,
      // @ts-expect-error - instance and grid are mutually exclusive
    } satisfies DataGridExternalProps<User, number>;
    const managedAliases = {
      rows: users,
      columns,
      getRowId: (row: User) => row.id,
      editable: true,
      clipboard: { copy: true },
      history: { limit: 10 },
    } satisfies DataGridProps<User, number>;

    // @ts-expect-error - the component rejects both instance sources at once
    const bothInstanceElement = <DataGrid instance={grid} grid={grid} />;
    const bothModeElement = (
      // @ts-expect-error - the component rejects external plus managed config
      <DataGrid instance={grid} rows={users} getRowId={(row: User) => row.id} />
    );

    void legacyExternalProps;
    void bothModes;
    void externalWriters;
    void externalColumns;
    void bothInstanceSources;
    void managedAliases;
    void bothInstanceElement;
    void bothModeElement;
  });
});
