// @vitest-environment jsdom
import { StrictMode } from "react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createDataGrid, DataGrid, useDataGridState } from "../../index";
import type { DataGridCellChange, DataGridExternalProps } from "../../index";
import type { DataGrid as DataGridInstance } from "../../types";
import { TextEditor } from "../../test-utils";
import type { Person } from "../../test-utils";

const people: readonly Person[] = [
  { id: 1, name: "Ada", role: "Engineer" },
  { id: 2, name: "Grace", role: "Admiral" },
];

function cell(container: HTMLElement, rowId: number, columnId: string): HTMLElement {
  const element = container.querySelector<HTMLElement>(
    `[data-row-id="${rowId}"][data-column-id="${columnId}"]`,
  );

  if (!element) {
    throw new Error(`Missing cell ${rowId}/${columnId}.`);
  }

  return element;
}

function createExternalGrid(
  options: {
    readonly commitEdit?: (change: DataGridCellChange<Person, number, string>) => void;
  } = {},
): DataGridInstance<Person, number, string> {
  return createDataGrid<Person, number, string>({
    rows: people.map((row) => ({ ...row })),
    columns: [
      { id: "name", getValue: (row) => row.name, component: TextEditor },
      { id: "role", getValue: (row) => row.role, component: TextEditor },
    ],
    getRowId: (row) => row.id,
    ...(options.commitEdit
      ? {
          commitEdit: ({ row, column, value }) => {
            const change: DataGridCellChange<Person, number, string> = {
              cell: { rowId: row.id, columnId: column.id },
              row,
              column,
              previousValue: column.getValue(row),
              value,
            };

            options.commitEdit?.(change);
          },
        }
      : {}),
  });
}

function ExternalProbe({
  grid,
}: {
  readonly grid: DataGridInstance<Person, number, string>;
}): ReactElement {
  const state = useDataGridState(grid);

  return (
    <span data-testid="external-active">
      {state.activeCell ? `${state.activeCell.rowId}/${state.activeCell.columnId}` : "none"}
    </span>
  );
}

afterEach(cleanup);

describe("Prebuilt DataGrid with an external instance", () => {
  it("renders the instance view and never creates or disposes the supplied instance", () => {
    const grid = createExternalGrid();
    const onGridReady = vi.fn();
    const props = {
      instance: grid,
      onGridReady,
      "aria-label": "External people",
    } satisfies DataGridExternalProps<Person, number>;
    const { container, unmount } = render(
      <>
        <DataGrid {...props} />
        <ExternalProbe grid={grid} />
      </>,
    );

    expect(screen.getByRole("grid", { name: "External people" })).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Name" })).toBeTruthy();
    expect(cell(container, 1, "name").textContent).toBe("Ada");
    expect(cell(container, 2, "role").textContent).toBe("Admiral");
    expect(onGridReady).toHaveBeenCalledWith(grid);

    unmount();

    expect(() => grid.subscribe(() => {})).not.toThrow();
    expect(grid.rows).toHaveLength(2);
  });

  it("uses the existing selection and keyboard behavior without a second state system", () => {
    const grid = createExternalGrid();
    const { container } = render(
      <>
        <DataGrid instance={grid} aria-label="External keyboard" />
        <ExternalProbe grid={grid} />
      </>,
    );
    const gridElement = screen.getByRole("grid", { name: "External keyboard" });

    act(() => {
      grid.selectCell({ rowId: 1, columnId: "name" });
    });

    expect(cell(container, 1, "name").getAttribute("aria-selected")).toBe("true");

    fireEvent.keyDown(gridElement, { key: "ArrowRight" });

    expect(cell(container, 1, "role").getAttribute("aria-selected")).toBe("true");
    expect(screen.getByTestId("external-active").textContent).toBe("1/role");

    fireEvent.pointerDown(cell(container, 2, "name"), {
      button: 0,
      pointerId: 1,
      isPrimary: true,
    });

    expect(cell(container, 2, "name").getAttribute("aria-selected")).toBe("true");
    expect(screen.getByTestId("external-active").textContent).toBe("2/name");
  });

  it("edits through the instance's own editor and commit contract", async () => {
    const commits: DataGridCellChange<Person, number, string>[] = [];
    const grid = createExternalGrid({
      commitEdit: (change) => {
        commits.push(change);
        Object.assign(change.row, { [change.cell.columnId]: change.value });
      },
    });
    const { container } = render(<DataGrid instance={grid} aria-label="External editing" />);

    act(() => {
      grid.selectCell({ rowId: 1, columnId: "name" });
    });
    fireEvent.keyDown(screen.getByRole("grid", { name: "External editing" }), { key: "F2" });

    const editor = await screen.findByRole("textbox", { name: "Edit cell" });

    fireEvent.change(editor, { target: { value: "Ada Lovelace" } });
    fireEvent.keyDown(editor, { key: "Enter" });

    await waitFor(() => {
      expect(grid.getState().editing).toBeNull();
    });
    expect(commits[0]?.value).toBe("Ada Lovelace");
    expect(cell(container, 1, "name").textContent).toBe("Ada Lovelace");
  });

  it("rerenders when the external owner applies an updated view", async () => {
    const grid = createExternalGrid();
    const { container } = render(<DataGrid instance={grid} aria-label="External view" />);

    act(() => {
      grid.updateView({
        rows: [
          { id: 2, name: "Grace", role: "Admiral" },
          { id: 1, name: "Ada", role: "Engineer" },
        ],
        columns: [
          { id: "role", getValue: (row) => row.role },
          { id: "name", getValue: (row) => row.name },
        ],
      });
    });

    await waitFor(() => {
      expect(screen.getByRole("columnheader", { name: "Role" })).toBeTruthy();
    });

    const headers = screen.getAllByRole("columnheader");
    expect(headers[0]?.textContent).toBe("Role");
    expect(headers[1]?.textContent).toBe("Name");
    expect(cell(container, 1, "role").textContent).toBe("Engineer");
  });

  it("supports presentation-only feature configuration", () => {
    const grid = createExternalGrid();
    const { container } = render(
      <DataGrid
        instance={grid}
        features={{ columnResizing: true, rowResizing: true }}
        aria-label="External presentation"
      />,
    );

    expect(screen.getByRole("separator", { name: "Resize Name column" })).toBeTruthy();
    expect(screen.getByRole("separator", { name: "Resize row 1" })).toBeTruthy();
    expect(container.querySelector(".data-grid-simple__row-head")).not.toBeNull();
  });

  it("rejects a runtime mix of external and managed configuration", () => {
    const grid = createExternalGrid();
    const mixedProps = {
      instance: grid,
      rows: people,
      getRowId: (row: Person) => row.id,
    } as unknown as DataGridExternalProps<Person, number>;

    expect(() => render(<DataGrid {...mixedProps} aria-label="Mixed" />)).toThrow(
      "DataGrid accepts either an external `instance` or managed",
    );
  });

  it("rejects supplying both instance and the deprecated grid alias", () => {
    const grid = createExternalGrid();
    const mixedProps = {
      instance: grid,
      grid,
    } as unknown as DataGridExternalProps<Person, number>;

    expect(() => render(<DataGrid {...mixedProps} aria-label="Both" />)).toThrow(
      "DataGrid accepts either `instance` or deprecated `grid`",
    );
  });

  it("keeps the deprecated grid alias working", () => {
    const grid = createExternalGrid();

    render(<DataGrid grid={grid} aria-label="External alias" />);

    expect(screen.getByRole("grid", { name: "External alias" })).toBeTruthy();
  });

  it("keeps one external instance across Strict Mode and ordinary rerenders", () => {
    const grid = createExternalGrid();
    const onGridReady = vi.fn();
    const { rerender } = render(
      <StrictMode>
        <DataGrid instance={grid} onGridReady={onGridReady} aria-label="External strict" />
      </StrictMode>,
    );

    rerender(
      <StrictMode>
        <DataGrid instance={grid} onGridReady={onGridReady} aria-label="External strict" />
      </StrictMode>,
    );

    expect(onGridReady).toHaveBeenCalledTimes(1);
    expect(onGridReady).toHaveBeenCalledWith(grid);
  });

  it("supports external row presentation, row headers, and empty states", async () => {
    const grid = createExternalGrid();
    const { container } = render(
      <DataGrid
        instance={grid}
        features={{ rowHeaders: true }}
        rowProps={({ row }) => ({ "data-owner": row.name })}
        getRowHeader={({ row }) => <span>{row.name}</span>}
        emptyState={<span>Nothing to show</span>}
        aria-label="External custom"
      />,
    );

    const firstRow = grid.rows[0];

    expect(container.querySelector('tr[data-row-id="1"]')?.getAttribute("data-owner")).toBe(
      firstRow?.name,
    );
    expect(container.querySelector(".data-grid-simple__row-head")?.textContent).toContain(
      firstRow?.name,
    );

    act(() => {
      grid.updateView({ rows: [] });
    });

    await waitFor(() => {
      expect(screen.getByText("Nothing to show")).toBeTruthy();
    });
  });
});
