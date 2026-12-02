// @vitest-environment jsdom
import { useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Grid, GridBody, GridCell, GridRow } from "../src/components/base/index.js";
import { createDataGrid } from "../src/grid/create-data-grid.js";
import { DataGridEditor } from "../src/components/base/data-grid-editor.js";
import { useDataGridCell, useDataGridView } from "../src/state/hooks.js";
import type {
  DataGrid,
  DataGridCellAddress,
  DataGridColumn,
  DataGridEditorProps,
} from "../src/types/index.js";

type Person = {
  id: number;
  name: string;
  role: string;
};

const columns: readonly DataGridColumn<Person, number, string>[] = [
  { id: "name", getValue: (row) => row.name },
  { id: "role", getValue: (row) => row.role },
];

function createRows(count = 3): Person[] {
  return Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    name: `Person ${index + 1}`,
    role: index % 2 === 0 ? "Engineer" : "Admiral",
  }));
}

function createViewGrid(rows = createRows()): DataGrid<Person, number, string> {
  return createDataGrid<Person, number, string>({
    rows,
    columns,
    getRowId: (row) => row.id,
    commitEdit: (context) => {
      (context.row as unknown as Record<string, unknown>)[String(context.column.id)] =
        context.value;
    },
  });
}

function ViewCell({
  grid,
  row,
  column,
}: {
  readonly grid: DataGrid<Person, number, string>;
  readonly row: Person;
  readonly column: DataGridColumn<Person, number, string>;
}): ReactElement {
  const cell = { rowId: row.id, columnId: column.id };
  const { editing, cellProps } = useDataGridCell(grid, cell);

  return (
    <div
      {...cellProps}
      data-testid={`vc-${row.id}-${column.id}`}
      onClick={(event) => {
        grid.selectCell(cell);
        event.currentTarget.focus();
      }}
    >
      {editing ? <DataGridEditor grid={grid} cell={cell} /> : String(column.getValue(row))}
    </div>
  );
}

function ViewHarness({ grid }: { readonly grid: DataGrid<Person, number, string> }): ReactElement {
  const { rows, columns: visibleColumns, version } = useDataGridView(grid);

  return (
    <div data-testid="view" data-version={version}>
      {rows.map((row) => (
        <div data-testid={`vr-${row.id}`} key={row.id}>
          {visibleColumns.map((column) => (
            <ViewCell key={column.id} grid={grid} row={row} column={column} />
          ))}
        </div>
      ))}
    </div>
  );
}

function RowAwareEditor(props: DataGridEditorProps<Person, number, string>): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    props.registerFocusTarget(inputRef.current);

    return () => {
      props.registerFocusTarget(null);
    };
  }, [props]);

  return (
    <div>
      <span data-testid="editor-row-name">{props.row.name}</span>
      <input
        ref={inputRef}
        data-testid="editor-input"
        value={String(props.value ?? "")}
        onChange={(event) => props.setValue(event.target.value)}
      />
    </div>
  );
}

afterEach(cleanup);

describe("React dynamic data view", () => {
  it("keeps the instance stable while replacing rows", () => {
    const grid = createViewGrid();
    render(<ViewHarness grid={grid} />);

    expect(screen.getByTestId("vr-1")).toBeTruthy();
    const nextRows = [
      { id: 2, name: "Grace", role: "Admiral" },
      { id: 3, name: "Linus", role: "Maintainer" },
      { id: 4, name: "Margaret", role: "Engineer" },
    ];

    act(() => {
      grid.updateView({ rows: nextRows });
    });

    expect(grid.getView().rows).toEqual(nextRows);
    expect(grid.updateView({ rows: grid.rows })).toMatchObject({ status: "unchanged" });
    expect(screen.queryByTestId("vr-1")).toBeNull();
    expect(screen.getByTestId("vr-3")).toBeTruthy();
    expect(screen.getByTestId("vr-4")).toBeTruthy();
    expect(screen.getByTestId("vc-4-name").textContent).toBe("Margaret");
  });

  it("reorders without recreation and preserves active identity", () => {
    const grid = createViewGrid();
    render(<ViewHarness grid={grid} />);

    fireEvent.click(screen.getByTestId("vc-1-name"));
    expect(grid.getState().activeCell).toEqual({ rowId: 1, columnId: "name" });

    act(() => {
      grid.updateView({ rows: [createRows()[1]!, createRows()[0]!, createRows()[2]!] });
    });

    const rows = screen.getAllByTestId(/^vr-/);

    expect(rows.map((row) => row.getAttribute("data-testid"))).toEqual(["vr-2", "vr-1", "vr-3"]);
    expect(grid.getState().activeCell).toEqual({ rowId: 1, columnId: "name" });
    expect(screen.getByTestId("vc-1-name").getAttribute("tabindex")).toBe("0");
  });

  it("clamps selection when a filtered view removes the active row", () => {
    const grid = createViewGrid();
    render(<ViewHarness grid={grid} />);

    fireEvent.click(screen.getByTestId("vc-1-name"));

    act(() => {
      grid.updateView({ rows: createRows().filter((row) => row.id !== 1) });
    });

    expect(grid.getState().activeCell).toEqual({ rowId: 2, columnId: "name" });
    expect(screen.getByTestId("vc-2-name").getAttribute("aria-selected")).toBe("true");
  });

  it("supports column visibility-like updates and exposes current columns", () => {
    const grid = createViewGrid();
    render(<ViewHarness grid={grid} />);

    act(() => {
      grid.updateView({ columns: [columns[1]!] });
    });

    expect(grid.columns.map((column) => column.id)).toEqual(["role"]);
    expect(screen.queryByTestId("vc-1-name")).toBeNull();
    expect(screen.getByTestId("vc-1-role").textContent).toBe("Engineer");
  });

  it("reorders columns without losing the active cell", () => {
    const grid = createViewGrid();
    render(<ViewHarness grid={grid} />);

    fireEvent.click(screen.getByTestId("vc-1-name"));

    act(() => {
      grid.updateView({ columns: [columns[1]!, columns[0]!] });
    });

    const cells = screen.getAllByTestId(/^vc-1-/);

    expect(cells.map((cell) => cell.getAttribute("data-testid"))).toEqual([
      "vc-1-role",
      "vc-1-name",
    ]);
    expect(grid.getState().activeCell).toEqual({ rowId: 1, columnId: "name" });
    expect(screen.getByTestId("vc-1-name").getAttribute("tabindex")).toBe("0");
  });

  it("handles rapid consecutive updates and reports the final view", () => {
    const grid = createViewGrid();
    render(<ViewHarness grid={grid} />);

    act(() => {
      grid.updateView({ rows: createRows().filter((row) => row.id === 1) });
      grid.updateView({ rows: createRows().filter((row) => row.id === 3) });
    });

    expect(grid.getView().rows.map((row) => row.id)).toEqual([3]);
    expect(screen.getByTestId("vr-3")).toBeTruthy();
    expect(screen.queryByTestId("vr-1")).toBeNull();
  });

  it("does not rerender view subscribers for selection or draft changes", () => {
    const grid = createViewGrid();
    let renders = 0;

    function Probe(): ReactElement {
      renders += 1;
      useDataGridView(grid);

      return <span data-testid="probe" />;
    }

    render(<Probe />);
    expect(renders).toBe(1);

    act(() => {
      grid.selectCell({ rowId: 1, columnId: "name" });
      grid.beginEdit({ rowId: 1, columnId: "name" });
    });

    expect(renders).toBe(1);

    act(() => {
      grid.updateView({ rows: createRows().slice(0, 2) });
    });

    expect(renders).toBe(2);
    expect(grid.getView()).toBe(grid.getView());
  });

  it("keeps a mounted editor's row reference current while preserving its draft", () => {
    const editorGrid = createDataGrid<Person, number, string>({
      rows: createRows(),
      columns: columns.map((column) => ({ ...column, component: RowAwareEditor })),
      getRowId: (row) => row.id,
      commitEdit: () => {},
    });

    render(<ProbeEditorCell grid={editorGrid} />);

    act(() => {
      editorGrid.beginEdit({ rowId: 1, columnId: "name" });
    });

    const sessionId = editorGrid.getState().editing?.id;

    expect(screen.getByTestId("editor-row-name").textContent).toBe("Person 1");

    act(() => {
      editorGrid.updateView({
        rows: [{ id: 1, name: "Server Person", role: "Engineer" }, ...createRows().slice(1)],
      });
    });

    expect(screen.getByTestId("editor-row-name").textContent).toBe("Server Person");
    expect(editorGrid.getState().editing?.id).toBe(sessionId);
    expect(editorGrid.getState().editing?.draftValue).toBe("Person 1");
  });

  it("unmounts an editor when the editing row is removed", () => {
    const grid = createDataGrid<Person, number, string>({
      rows: createRows(),
      columns: columns.map((column) => ({ ...column, component: RowAwareEditor })),
      getRowId: (row) => row.id,
      commitEdit: () => {},
    });

    render(<ProbeEditorCell grid={grid} />);

    act(() => {
      grid.beginEdit({ rowId: 1, columnId: "name" });
    });

    expect(screen.getByTestId("editor-row-name")).toBeTruthy();

    act(() => {
      grid.updateView({ rows: createRows().filter((row) => row.id !== 1) });
    });

    expect(screen.queryByTestId("editor-row-name")).toBeNull();
    expect(grid.getState().editing).toBeNull();
  });

  it("updates Components API row lookups without remounting the grid", () => {
    const grid = createViewGrid();

    function ComponentsView(): ReactElement {
      const { rows } = useDataGridView(grid);

      return (
        <Grid instance={grid} as="table" aria-label="Dynamic components grid">
          <GridBody as="tbody">
            {rows.map((row) => (
              <GridRow key={row.id} as="tr" rowId={row.id}>
                {grid.columns.map((column) => (
                  <GridCell key={column.id} as="td" columnId={column.id}>
                    {({ value }) => String(value)}
                  </GridCell>
                ))}
              </GridRow>
            ))}
          </GridBody>
        </Grid>
      );
    }

    render(<ComponentsView />);

    act(() => {
      grid.updateView({
        rows: [
          { id: 2, name: "Grace Hopper", role: "Admiral" },
          { id: 4, name: "Margaret", role: "Engineer" },
        ],
      });
    });

    expect(screen.getByText("Grace Hopper")).toBeTruthy();
    expect(screen.queryByText("Person 1")).toBeNull();
  });

  it("recovers focus to the clamped active cell across a virtual window", async () => {
    const scrollRef: { current: (cell: DataGridCellAddress<number, string>) => void } = {
      current: () => {},
    };
    const grid = createDataGrid<Person, number, string>({
      rows: createRows(6),
      columns,
      getRowId: (row) => row.id,
      commitEdit: () => {},
      virtualization: {
        scrollToCell: ({ cell }) => {
          scrollRef.current(cell);
        },
        focusTimeoutMs: 100,
      },
    });

    function Window(): ReactElement {
      const { rows } = useDataGridView(grid);
      const [start, setStart] = useState(0);
      const windowRows = rows.slice(start, start + 2);

      useEffect(() => {
        scrollRef.current = (cell) => {
          const index = grid.getView().rows.findIndex((row) => row.id === cell.rowId);

          if (index !== -1) {
            setStart(index);
          }
        };
      }, []);

      return (
        <div>
          {windowRows.map((row) => (
            <div key={row.id}>
              {grid.columns.map((column) => (
                <WindowCell key={column.id} grid={grid} row={row} column={column} />
              ))}
            </div>
          ))}
        </div>
      );
    }

    render(<Window />);
    fireEvent.click(screen.getByTestId("vc-2-name"));
    expect(document.activeElement).toBe(screen.getByTestId("vc-2-name"));

    act(() => {
      grid.updateView({ rows: createRows(6).filter((row) => row.id !== 2) });
    });

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByTestId("vc-3-name"));
    });
    expect(grid.getState().activeCell).toEqual({ rowId: 3, columnId: "name" });
  });
});

function ProbeEditorCell({
  grid,
}: {
  readonly grid: DataGrid<Person, number, string>;
}): ReactElement {
  const cell = { rowId: 1, columnId: "name" };
  const { editing } = useDataGridCell(grid, cell);

  return editing ? <DataGridEditor grid={grid} cell={cell} /> : <span>not editing</span>;
}

function WindowCell({
  grid,
  row,
  column,
}: {
  readonly grid: DataGrid<Person, number, string>;
  readonly row: Person;
  readonly column: DataGridColumn<Person, number, string>;
}): ReactElement {
  const cell = { rowId: row.id, columnId: column.id };
  const { editing, cellProps } = useDataGridCell(grid, cell);

  return (
    <div
      {...cellProps}
      data-testid={`vc-${row.id}-${column.id}`}
      onClick={(event) => {
        grid.selectCell(cell);
        event.currentTarget.focus();
      }}
    >
      {editing ? <DataGridEditor grid={grid} cell={cell} /> : String(column.getValue(row))}
    </div>
  );
}
