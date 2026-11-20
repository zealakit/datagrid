import { useEffect, useRef } from "react";
import type { ReactElement } from "react";
import { getDataGridRowProps, useDataGridContainer } from "../../src/a11y/a11y.js";
import { createDataGrid } from "../../src/grid/create-data-grid.js";
import { DataGridEditor } from "../../src/components/base/data-grid-editor.js";
import { useDataGridCell } from "../../src/state/hooks.js";
import { useDataGridKeyboard } from "../../src/keyboard/keyboard.js";
import type {
  CellActivationMode,
  DataGrid,
  DataGridCapabilities,
  DataGridCellChangeCommitHandler,
  DataGridCellChangeValidator,
  DataGridCellEditabilityResolver,
  DataGridCellValue,
  DataGridColumn,
  DataGridCommitHandler,
  DataGridHistoryOptions,
  DataGridKeyboardOptions,
  DataGridEditorComponent,
  DataGridEditorProps,
  DataGridValidator,
  DataGridVirtualizationOptions,
} from "../../src/types/index.js";

export type Person = {
  id: number;
  name: string;
  role: string;
};

export function TextEditor(props: DataGridEditorProps<Person, number, string>): ReactElement {
  const { value, setValue, commit, cancel, error, a11y, registerFocusTarget } = props;
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    registerFocusTarget(inputRef.current);

    return () => {
      registerFocusTarget(null);
    };
  }, [registerFocusTarget]);

  return (
    <div>
      <input
        {...a11y.editorProps}
        ref={inputRef}
        data-testid="editor-input"
        aria-label="Edit cell"
        value={typeof value === "string" ? value : String(value ?? "")}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            event.stopPropagation();
            void commit();
          } else if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            cancel();
          }
        }}
      />
      {error && a11y.errorProps ? (
        <div {...a11y.errorProps} data-testid="editor-error">
          {String(error.cause)}
        </div>
      ) : null}
      <button type="button" data-testid="editor-save" onClick={() => void commit()}>
        Save
      </button>
      <button type="button" data-testid="editor-cancel" onClick={cancel}>
        Cancel
      </button>
    </div>
  );
}

export type TestGridOptions = {
  readonly validateEdit?: DataGridValidator<Person, number, string>;
  readonly commitEdit?: DataGridCommitHandler<Person, number, string>;
  readonly editor?: DataGridEditorComponent<Person, number, string>;
  readonly rows?: readonly Person[];
  readonly commitCellChanges?: DataGridCellChangeCommitHandler<Person, number, string>;
  readonly validateCellChange?: DataGridCellChangeValidator<Person, number, string>;
  readonly history?: DataGridHistoryOptions;
  readonly virtualization?: DataGridVirtualizationOptions<number, string>;
  readonly cellActivationMode?: CellActivationMode;
  readonly capabilities?: DataGridCapabilities;
  readonly isCellEditable?: DataGridCellEditabilityResolver<Person, number, string>;
};

export type TestGrid = {
  readonly grid: DataGrid<Person, number, string>;
  readonly rows: readonly Person[];
  readonly columns: readonly DataGridColumn<Person, number, string>[];
};

export function createTestGrid(options: TestGridOptions = {}): TestGrid {
  const rows = options.rows ?? [
    { id: 1, name: "Ada", role: "Engineer" },
    { id: 2, name: "Grace", role: "Admiral" },
  ];
  const columns: readonly DataGridColumn<Person, number, string>[] = [
    { id: "name", getValue: (row) => row.name, component: options.editor ?? TextEditor },
    { id: "role", getValue: (row) => row.role, component: options.editor ?? TextEditor },
  ];
  const validateEdit = options.validateEdit;
  const commitCellChanges =
    options.commitCellChanges ??
    ((changes) => {
      for (const change of changes) {
        (change.row as unknown as Record<string, DataGridCellValue>)[String(change.column.id)] =
          change.value;
      }
    });
  const validateCellChange = options.validateCellChange;
  const commitEdit =
    options.commitEdit ??
    ((context) => {
      (context.row as unknown as Record<string, DataGridCellValue>)[String(context.column.id)] =
        context.value;
    });

  const grid = createDataGrid<Person, number, string>({
    rows,
    columns,
    getRowId: (row) => row.id,
    ...(validateEdit ? { validateEdit } : {}),
    commitEdit,
    commitCellChanges,
    ...(validateCellChange ? { validateCellChange } : {}),
    ...(options.history ? { history: options.history } : {}),
    ...(options.virtualization ? { virtualization: options.virtualization } : {}),
    ...(options.cellActivationMode ? { cellActivationMode: options.cellActivationMode } : {}),
    ...(options.capabilities ? { capabilities: options.capabilities } : {}),
    ...(options.isCellEditable ? { isCellEditable: options.isCellEditable } : {}),
  });

  return { grid, rows, columns };
}

function HarnessCell({
  grid,
  row,
  column,
}: {
  readonly grid: DataGrid<Person, number, string>;
  readonly row: Person;
  readonly column: DataGridColumn<Person, number, string>;
}) {
  const cell = { rowId: row.id, columnId: column.id };
  const { editing, cellProps } = useDataGridCell(grid, cell);

  return (
    <div
      {...cellProps}
      data-testid={`cell-${row.id}-${column.id}`}
      onClick={(event) => {
        if (!editing) {
          grid.selectCell(cell);
          event.currentTarget.focus();
        }
      }}
    >
      {editing ? null : <span>{String(column.getValue(row))}</span>}
      <DataGridEditor grid={grid} cell={cell} />
    </div>
  );
}

export function GridHarness({
  grid,
  keyboardOptions,
}: {
  readonly grid: DataGrid<Person, number, string>;
  readonly keyboardOptions?: DataGridKeyboardOptions<number, string>;
}): ReactElement {
  const onKeyDown = useDataGridKeyboard(grid, keyboardOptions);
  const { gridProps } = useDataGridContainer(grid, {
    rowCount: grid.rows.length,
    columnCount: grid.columns.length,
  });

  return (
    <div {...gridProps} aria-label="Test grid" data-testid="grid" onKeyDown={onKeyDown}>
      {grid.rows.map((row, rowIndex) => (
        <div {...getDataGridRowProps({ rowIndex: rowIndex + 1 })} key={row.id}>
          {grid.columns.map((column) => (
            <HarnessCell key={String(column.id)} grid={grid} row={row} column={column} />
          ))}
        </div>
      ))}
    </div>
  );
}
