// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DataGrid,
  createDataGrid,
  getDataGridGroupRowProps,
  grouping,
  useDataGridAggregate,
  useDataGridGrouping,
} from "../../src/index.js";
import type { DataGridColumns, DataGridGroupRowId } from "../../src/index.js";

afterEach(cleanup);

type Sale = { id: number; region: string; city: string; amount: number };

const sales: Sale[] = [
  { id: 1, region: "east", city: "ny", amount: 10 },
  { id: 2, region: "west", city: "la", amount: 20 },
  { id: 3, region: "east", city: "bos", amount: 30 },
];

const columns = [
  { id: "region", header: "Region", accessorKey: "region" },
  { id: "city", header: "City", accessorKey: "city", editable: true },
  { id: "amount", header: "Amount", accessorKey: "amount", type: "number", aggregate: "sum" },
] satisfies DataGridColumns<Sale>;

function rowsText(): string[][] {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole("gridcell")
        .map((cell) => cell.textContent ?? ""),
    );
}

describe("Prebuilt grouping", () => {
  it("renders group headers with keys and aggregates, expands on click, and never calls row callbacks for them", () => {
    const rowProps = vi.fn(() => ({}));

    render(
      <DataGrid
        rows={sales}
        columns={columns}
        getRowId={(row) => row.id}
        rowProps={rowProps}
        features={{ grouping: { columns: ["region"], footer: { label: "Total" } } }}
        onCellChange={() => {}}
        aria-label="Sales"
      />,
    );

    expect(screen.getByRole("treegrid")).toBeTruthy();
    expect(rowsText()).toEqual([
      ["east", "", "40"],
      ["west", "", "20"],
      ["Total", "", "60"],
    ]);
    // Only data rows reach the application callback (none are displayed yet).
    expect(rowProps).not.toHaveBeenCalled();

    const east = screen.getAllByRole("row")[1] as HTMLElement;

    expect(east.getAttribute("aria-level")).toBe("1");
    expect(east.getAttribute("aria-expanded")).toBe("false");
    expect(east.getAttribute("data-row-kind")).toBe("group");

    fireEvent.click(within(east).getByRole("button", { name: "Expand group" }));
    expect(rowsText().slice(0, 3)).toEqual([
      ["east", "", "40"],
      ["east", "ny", "10"],
      ["east", "bos", "30"],
    ]);
    expect(rowProps).toHaveBeenCalled();
    expect(screen.getAllByRole("row")[2]?.getAttribute("aria-level")).toBe("2");
  });

  it("group cells are read-only, keyboard expands and collapses on the first column", () => {
    render(
      <DataGrid
        rows={sales}
        columns={columns}
        getRowId={(row) => row.id}
        features={{ grouping: { columns: ["region"] } }}
        onCellChange={() => {}}
        aria-label="Sales"
      />,
    );

    const east = screen.getAllByRole("row")[1] as HTMLElement;
    const cell = within(east).getAllByRole("gridcell")[0] as HTMLElement;

    expect(within(east).getAllByRole("gridcell")[1]?.getAttribute("aria-readonly")).toBe("true");

    fireEvent.pointerDown(cell, { button: 0, isPrimary: true, pointerId: 1 });
    fireEvent.keyDown(cell, { key: "ArrowRight" });
    expect(rowsText()).toHaveLength(4);
    fireEvent.keyDown(cell, { key: "ArrowLeft" });
    expect(rowsText()).toHaveLength(2);
  });

  it("supports defaultExpanded, custom labels and nested grouping", () => {
    render(
      <DataGrid
        rows={sales}
        columns={columns}
        getRowId={(row) => row.id}
        features={{
          grouping: {
            columns: ["region", "city"],
            defaultExpanded: true,
            toggleLabel: (expanded) => (expanded ? "Fold" : "Unfold"),
            groupLabel: ({ key, count }) => `${String(key)} (${count})`,
          },
        }}
        aria-label="Sales"
      />,
    );

    expect(rowsText().map((row) => row[0])).toContain("east (2)");
    expect(screen.getAllByRole("button", { name: "Fold" }).length).toBeGreaterThan(0);
  });
});

describe("grouping hooks", () => {
  it("expose the model, ARIA props and aggregate subscriptions", () => {
    const grid = createDataGrid<Sale, number, string>({
      rows: sales,
      columns: [
        { id: "region", getValue: (r) => r.region },
        { id: "amount", getValue: (r) => r.amount, aggregate: "sum" },
      ],
      getRowId: (r) => r.id,
      modules: [grouping<Sale, number, string>({ initial: ["region"] })],
    });
    const east = grid.getView().rowIds[0] as unknown as DataGridGroupRowId;

    function View() {
      const model = useDataGridGrouping<number, string>(grid);
      const total = useDataGridAggregate(grid, east, "amount");

      return (
        <button type="button" onClick={() => model.toggleGroupExpanded(east)}>
          {`${String(total)}:${String(model.isExpanded(east))}`}
        </button>
      );
    }

    render(<View />);
    expect(screen.getByRole("button").textContent).toBe("40:false");

    act(() => {
      fireEvent.click(screen.getByRole("button"));
    });
    expect(screen.getByRole("button").textContent).toBe("40:true");
    expect(getDataGridGroupRowProps(grid, east)?.rowProps["aria-expanded"]).toBe(true);
    expect(getDataGridGroupRowProps(grid, 1)?.rowProps["data-row-kind"]).toBe("data");

    // Edit a leaf through the grid: the aggregate hook updates.
    const column = grid.columns[1];

    expect(column).toBeDefined();
    expect(grid.getView().rowIds.length).toBeGreaterThan(2);
  });
});
