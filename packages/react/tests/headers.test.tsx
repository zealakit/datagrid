// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  Grid,
  GridBody,
  GridCell,
  GridCornerHeader,
  GridHeader,
  GridHeaderRow,
  GridRow,
  GridRowHeader,
  GridSelectableColumnHeader,
} from "../src/components/base/index.js";
import { createDataGrid } from "../src/grid/create-data-grid.js";
import { getDataGridColumnLabel, useDataGridHeaderConfig } from "../src/headers/headers.js";
import type { DataGrid, DataGridColumn } from "../src/types/index.js";

type Person = { id: number; name: string; role: string };

const rows: readonly Person[] = [
  { id: 1, name: "Ada", role: "Engineer" },
  { id: 2, name: "Grace", role: "Admiral" },
];

const columns: readonly DataGridColumn<Person, number, string>[] = [
  { id: "name", getValue: (row) => row.name },
  { id: "role", getValue: (row) => row.role },
];

function createHeaderGrid(
  headers?: Parameters<typeof createDataGrid<Person, number, string>>[0]["headers"],
): DataGrid<Person, number, string> {
  return createDataGrid<Person, number, string>({
    rows,
    columns,
    getRowId: (row) => row.id,
    ...(headers ? { headers } : {}),
    commitEdit: (context) => {
      (context.row as unknown as Record<string, unknown>)[String(context.column.id)] =
        context.value;
    },
  });
}

function HeaderedGrid({ grid }: { readonly grid: DataGrid<Person, number, string> }) {
  return (
    <Grid instance={grid} as="table" aria-label="Headered grid">
      <GridHeader as="thead">
        <GridHeaderRow as="tr">
          <GridCornerHeader aria-label="Select all" />
          {columns.map((column, index) => (
            <GridSelectableColumnHeader<Person, number, string>
              key={column.id}
              as="th"
              columnId={column.id}
              columnIndex={index + 2}
            >
              {getDataGridColumnLabel(index + 1)}
            </GridSelectableColumnHeader>
          ))}
        </GridHeaderRow>
      </GridHeader>
      <GridBody as="tbody">
        {rows.map((row, rowIndex) => (
          <GridRow key={row.id} as="tr" rowId={row.id} rowIndex={rowIndex + 2}>
            <GridRowHeader<Person, number> />
            {columns.map((column, index) => (
              <GridCell<Person, number, string>
                key={column.id}
                as="td"
                columnId={column.id}
                columnIndex={index + 2}
              >
                {({ value }) => String(value)}
              </GridCell>
            ))}
          </GridRow>
        ))}
      </GridBody>
    </Grid>
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  delete (document as { elementFromPoint?: unknown }).elementFromPoint;
});

describe("spreadsheet headers", () => {
  it("generates spreadsheet labels", () => {
    expect(getDataGridColumnLabel(1)).toBe("A");
    expect(getDataGridColumnLabel(26)).toBe("Z");
    expect(getDataGridColumnLabel(27)).toBe("AA");
    expect(getDataGridColumnLabel(52)).toBe("AZ");
    expect(getDataGridColumnLabel(53)).toBe("BA");
  });

  it("renders row/column headers with stable labels and a corner", () => {
    const grid = createHeaderGrid();
    render(<HeaderedGrid grid={grid} />);

    expect(screen.getByRole("columnheader", { name: "A" })).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "B" })).toBeTruthy();
    expect(screen.getByRole("rowheader", { name: "1" })).toBeTruthy();
    expect(screen.getByRole("rowheader", { name: "2" })).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Select all" })).toBeTruthy();
    expect(screen.getByRole("rowheader", { name: "1" }).getAttribute("aria-selected")).toBe(
      "false",
    );
  });

  it("selects a whole row by clicking its header", () => {
    const grid = createHeaderGrid();
    render(<HeaderedGrid grid={grid} />);
    const rowHeader = screen.getByRole("rowheader", { name: "2" });

    act(() => {
      fireEvent.pointerDown(rowHeader, {
        button: 0,
        isPrimary: true,
        pointerId: 1,
      });
    });

    expect(grid.isRowSelected(2)).toBe(true);
    expect(rowHeader.getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("rowheader", { name: "1" }).getAttribute("aria-selected")).toBe(
      "false",
    );
    expect(
      screen.getByText("Grace").closest("[data-data-grid-cell]")?.getAttribute("aria-selected"),
    ).toBe("true");
  });

  it("selects a whole column by clicking its header", () => {
    const grid = createHeaderGrid();
    render(<HeaderedGrid grid={grid} />);
    const columnHeader = screen.getByRole("columnheader", { name: "B" });

    act(() => {
      fireEvent.pointerDown(columnHeader, {
        button: 0,
        isPrimary: true,
        pointerId: 2,
      });
    });

    expect(grid.isColumnSelected("role")).toBe(true);
    expect(columnHeader.getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("columnheader", { name: "A" }).getAttribute("aria-selected")).toBe(
      "false",
    );
  });

  it("selects all rows and columns from the corner", () => {
    const grid = createHeaderGrid();
    render(<HeaderedGrid grid={grid} />);
    const corner = screen.getByRole("columnheader", { name: "Select all" });

    act(() => {
      fireEvent.pointerDown(corner, { button: 0, isPrimary: true, pointerId: 3 });
    });

    expect(grid.isAllSelected()).toBe(true);
    expect(corner.getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("rowheader", { name: "1" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("rowheader", { name: "2" }).getAttribute("aria-selected")).toBe("true");
  });

  it("supports keyboard whole-row/column selection", () => {
    const grid = createHeaderGrid();
    render(<HeaderedGrid grid={grid} />);

    fireEvent.keyDown(screen.getByRole("rowheader", { name: "1" }), { key: "Enter" });
    expect(grid.isRowSelected(1)).toBe(true);

    fireEvent.keyDown(screen.getByRole("columnheader", { name: "A" }), { key: " " });
    expect(grid.isColumnSelected("name")).toBe(true);
  });

  it("drags across row headers to select a row range", () => {
    const grid = createHeaderGrid();
    render(<HeaderedGrid grid={grid} />);
    const row1 = screen.getByRole("rowheader", { name: "1" });
    const row2 = screen.getByRole("rowheader", { name: "2" });

    Object.defineProperty(document, "elementFromPoint", {
      configurable: true,
      value: () => row2,
    });

    act(() => {
      fireEvent.pointerDown(row1, { button: 0, isPrimary: true, pointerId: 4 });
      fireEvent.pointerMove(window, {
        pointerId: 4,
        clientX: 10,
        clientY: 20,
      });
      fireEvent.pointerUp(window, { pointerId: 4 });
    });

    expect(grid.isRowSelected(1)).toBe(true);
    expect(grid.isRowSelected(2)).toBe(true);
  });

  it("drags across column headers to select a column range", () => {
    const grid = createHeaderGrid();
    render(<HeaderedGrid grid={grid} />);
    const columnA = screen.getByRole("columnheader", { name: "A" });
    const columnB = screen.getByRole("columnheader", { name: "B" });

    Object.defineProperty(document, "elementFromPoint", {
      configurable: true,
      value: () => columnB,
    });

    act(() => {
      fireEvent.pointerDown(columnA, { button: 0, isPrimary: true, pointerId: 5 });
      fireEvent.pointerMove(window, { pointerId: 5, clientX: 10, clientY: 20 });
      fireEvent.pointerUp(window, { pointerId: 5 });
    });

    expect(grid.isColumnSelected("name")).toBe(true);
    expect(grid.isColumnSelected("role")).toBe(true);
  });

  it("reads independent header configuration", () => {
    const grid = createHeaderGrid({
      showRowHeaders: false,
      showColumnHeaders: true,
      rowHeaderWidth: 64,
    });

    function Probe() {
      const config = useDataGridHeaderConfig(grid);
      return <span data-testid="header-config">{JSON.stringify(config)}</span>;
    }

    render(<Probe />);
    const config = JSON.parse(screen.getByTestId("header-config").textContent ?? "{}") as {
      showRowHeaders: boolean;
      showColumnHeaders: boolean;
      showCornerHeader: boolean;
      rowHeaderWidth: number;
    };

    expect(config.showRowHeaders).toBe(false);
    expect(config.showColumnHeaders).toBe(true);
    expect(config.showCornerHeader).toBe(false);
    expect(config.rowHeaderWidth).toBe(64);
  });
});

describe("header focus strategy", () => {
  it("keeps one tab stop per axis and moves focus with arrow keys", () => {
    const grid = createHeaderGrid();

    render(<HeaderedGrid grid={grid} />);

    const rowHeaders = screen.getAllByRole("rowheader");
    const columnA = screen.getByRole("columnheader", { name: "A" });
    const columnB = screen.getByRole("columnheader", { name: "B" });
    const corner = screen.getByRole("columnheader", { name: "Select all" });

    expect(rowHeaders[0]?.tabIndex).toBe(0);
    expect(rowHeaders[1]?.tabIndex).toBe(-1);
    expect(columnA.tabIndex).toBe(0);
    expect(columnB.tabIndex).toBe(-1);
    expect(corner.tabIndex).toBe(-1);

    act(() => {
      rowHeaders[0]?.focus();
    });
    fireEvent.keyDown(rowHeaders[0] as HTMLElement, { key: "ArrowDown" });
    expect(document.activeElement).toBe(rowHeaders[1]);

    act(() => {
      columnA.focus();
    });
    fireEvent.keyDown(columnA, { key: "ArrowRight" });
    expect(document.activeElement).toBe(columnB);
  });

  it("resizes a column from its focused header without a handle tab stop", () => {
    const grid = createHeaderGrid();

    render(<HeaderedGrid grid={grid} />);

    const columnA = screen.getByRole("columnheader", { name: "A" });
    const before = grid.getColumnWidth("name");

    columnA.focus();
    fireEvent.keyDown(columnA, { key: "ArrowRight", shiftKey: true });

    expect(grid.getColumnWidth("name")).toBe((before ?? 0) + 8);
  });

  it("does not create a tab stop for every header and resize handle", () => {
    const grid = createHeaderGrid();

    render(<HeaderedGrid grid={grid} />);

    expect(document.querySelectorAll('[tabindex="0"]')).toHaveLength(3);
    expect(document.querySelectorAll('[data-data-grid-resize-handle][tabindex="0"]')).toHaveLength(
      0,
    );
  });
});
