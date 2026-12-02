// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createDataGrid } from "../src/grid/create-data-grid.js";
import {
  Grid,
  GridBody,
  GridCell,
  GridColumnHeader,
  GridHeader,
  GridHeaderRow,
  GridRow,
} from "../src/components/base/index.js";
import { GridColumnResizeHandle, GridRowResizeHandle } from "../src/components/base/index.js";
import {
  useDataGridColumnSize,
  useDataGridRowSize,
  useDataGridSizing,
} from "../src/sizing/sizing.js";
import type {
  DataGrid,
  DataGridAutoFitMeasurementContext,
  DataGridAutoFitOptions,
} from "../src/types/index.js";

type Row = { id: number; name: string; role: string };

const rows: readonly Row[] = [
  { id: 1, name: "Ada", role: "Engineer" },
  { id: 2, name: "Grace", role: "Admiral" },
];

const columns = [
  { id: "name", getValue: (row: Row) => row.name, minWidth: 80, maxWidth: 260 },
  { id: "role", getValue: (row: Row) => row.role },
];

function createGrid(
  autoFit?: DataGridAutoFitOptions<Row, number, string>,
): DataGrid<Row, number, string> {
  return createDataGrid<Row, number, string>({
    rows,
    columns,
    getRowId: (row) => row.id,
    sizing: {
      defaultColumnWidth: 160,
      defaultRowHeight: 36,
      rowSizing: (row) => (row.id === 1 ? { minHeight: 30, maxHeight: 80 } : {}),
      ...(autoFit ? { autoFit } : {}),
    },
  });
}

function ResizableGrid({ grid }: { readonly grid: DataGrid<Row, number, string> }) {
  return (
    <Grid instance={grid} as="table" aria-label="Resizable grid">
      <GridHeader as="thead">
        <GridHeaderRow as="tr">
          <GridColumnHeader<Row, number, string> as="th" columnId="name">
            Name
            <GridColumnResizeHandle aria-label="Resize name column" />
          </GridColumnHeader>
          <GridColumnHeader<Row, number, string> as="th" columnId="role">
            Role
            <GridColumnResizeHandle aria-label="Resize role column" />
          </GridColumnHeader>
          <th />
        </GridHeaderRow>
      </GridHeader>
      <GridBody as="tbody">
        {rows.map((row) => (
          <GridRow key={row.id} as="tr" rowId={row.id}>
            <GridCell<Row, number, string> as="td" columnId="name">
              {row.name}
            </GridCell>
            <GridCell<Row, number, string> as="td" columnId="role">
              {row.role}
            </GridCell>
            <td>
              <GridRowResizeHandle aria-label={`Resize row ${row.id}`} />
            </td>
          </GridRow>
        ))}
      </GridBody>
    </Grid>
  );
}

afterEach(cleanup);

describe("React sizing", () => {
  it("renders column and row resize handles with ARIA values", () => {
    const grid = createGrid();
    render(<ResizableGrid grid={grid} />);

    const columnHandle = screen.getByRole("separator", { name: "Resize name column" });

    expect(columnHandle.getAttribute("aria-orientation")).toBe("vertical");
    expect(columnHandle.getAttribute("aria-valuenow")).toBe("160");
    expect(columnHandle.getAttribute("aria-valuemin")).toBe("80");
    expect(columnHandle.getAttribute("aria-valuemax")).toBe("260");
    expect(columnHandle.tabIndex).toBe(-1);

    const rowHandle = screen.getByRole("separator", { name: "Resize row 1" });

    expect(rowHandle.getAttribute("aria-orientation")).toBe("horizontal");
    expect(rowHandle.getAttribute("aria-valuenow")).toBe("36");
    expect(rowHandle.getAttribute("aria-valuemin")).toBe("30");
    expect(rowHandle.getAttribute("aria-valuemax")).toBe("80");
  });

  it("auto-fits a column from a measurement hook and respects max constraints", () => {
    let captured:
      | (DataGridAutoFitMeasurementContext<Row, number, string> & { columnId: string })
      | undefined;
    const measureColumn = vi.fn(
      (context: DataGridAutoFitMeasurementContext<Row, number, string> & { columnId: string }) => {
        captured = context;
        return 240;
      },
    );
    const grid = createGrid({ measureColumn });
    render(<ResizableGrid grid={grid} />);
    const handle = screen.getByRole("separator", { name: "Resize name column" });

    fireEvent.doubleClick(handle);

    expect(measureColumn).toHaveBeenCalled();
    expect(captured?.columnId).toBe("name");
    expect(captured?.elements.length).toBeGreaterThan(0);
    expect(grid.getColumnWidth("name")).toBe(240);
    expect(grid.getSizingState().resize).toBeNull();

    fireEvent.doubleClick(handle);
    expect(grid.getColumnWidth("name")).toBe(240);
  });

  it("does not notify when auto-fit resolves to the existing size", () => {
    const grid = createGrid({ measureColumn: () => 160 });
    render(<ResizableGrid grid={grid} />);
    let notifications = 0;
    const unsubscribe = grid.subscribeSizing(() => {
      notifications += 1;
    });

    fireEvent.doubleClick(screen.getByRole("separator", { name: "Resize name column" }));

    expect(grid.getColumnWidth("name")).toBe(160);
    expect(notifications).toBe(0);
    unsubscribe();
  });

  it("preserves the current size when a measurement hook returns an invalid value", () => {
    const grid = createGrid({ measureColumn: () => Number.NaN });
    render(<ResizableGrid grid={grid} />);

    fireEvent.doubleClick(screen.getByRole("separator", { name: "Resize name column" }));

    expect(grid.getColumnWidth("name")).toBe(160);
  });

  it("clamps auto-fit column and row results to configured constraints", () => {
    const grid = createGrid({
      measureColumn: () => 999,
      measureRow: () => 999,
    });
    render(<ResizableGrid grid={grid} />);

    fireEvent.doubleClick(screen.getByRole("separator", { name: "Resize name column" }));
    fireEvent.doubleClick(screen.getByRole("separator", { name: "Resize row 1" }));

    expect(grid.getColumnWidth("name")).toBe(260);
    expect(grid.getRowHeight(1)).toBe(80);
  });

  it("auto-fits row height through the measurement hook", () => {
    const grid = createGrid({ measureRow: () => 64 });
    render(<ResizableGrid grid={grid} />);

    fireEvent.doubleClick(screen.getByRole("separator", { name: "Resize row 1" }));

    expect(grid.getRowHeight(1)).toBe(64);
  });

  it("ignores double-clicks on header content and cell content", () => {
    const measureColumn = vi.fn(() => 240);
    const measureRow = vi.fn(() => 64);
    const grid = createGrid({ measureColumn, measureRow });
    render(<ResizableGrid grid={grid} />);

    fireEvent.doubleClick(screen.getByText("Name"));
    fireEvent.doubleClick(screen.getByText("Ada"));

    expect(measureColumn).not.toHaveBeenCalled();
    expect(measureRow).not.toHaveBeenCalled();
    expect(grid.getColumnWidth("name")).toBe(160);
    expect(grid.getRowHeight(1)).toBe(36);
  });

  it("keeps manual drag resizing independent of auto-fit", () => {
    const measureColumn = vi.fn(() => 240);
    const grid = createGrid({ measureColumn });
    render(<ResizableGrid grid={grid} />);
    const handle = screen.getByRole("separator", { name: "Resize name column" });

    act(() => {
      fireEvent.pointerDown(handle, {
        button: 0,
        isPrimary: true,
        pointerId: 9,
        clientX: 100,
      });
      fireEvent.pointerMove(window, { pointerId: 9, clientX: 130, buttons: 1 });
      fireEvent.pointerUp(window, { pointerId: 9, clientX: 130 });
    });

    expect(grid.getColumnWidth("name")).toBe(190);
    expect(measureColumn).not.toHaveBeenCalled();
  });

  it("drags and commits a column width", () => {
    const grid = createGrid();
    render(<ResizableGrid grid={grid} />);

    const handle = screen.getByRole("separator", { name: "Resize name column" });

    act(() => {
      fireEvent.pointerDown(handle, {
        button: 0,
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
      });
      fireEvent.pointerMove(window, { pointerId: 1, clientX: 150, buttons: 1 });
    });

    expect(grid.getColumnWidth("name")).toBe(210);
    expect(handle.getAttribute("aria-valuenow")).toBe("210");

    act(() => {
      fireEvent.pointerUp(window, { pointerId: 1, clientX: 150 });
    });

    expect(grid.getColumnWidth("name")).toBe(210);
    expect(grid.getSizingState().resize).toBeNull();
  });

  it("drags and commits a row height", () => {
    const grid = createGrid();
    render(<ResizableGrid grid={grid} />);

    const handle = screen.getByRole("separator", { name: "Resize row 1" });

    act(() => {
      fireEvent.pointerDown(handle, {
        button: 0,
        isPrimary: true,
        pointerId: 2,
        clientY: 100,
      });
      fireEvent.pointerMove(window, { pointerId: 2, clientY: 120, buttons: 1 });
    });

    expect(grid.getRowHeight(1)).toBe(56);

    act(() => {
      fireEvent.pointerUp(window, { pointerId: 2, clientY: 120 });
    });

    expect(grid.getRowHeight(1)).toBe(56);
  });

  it("cancels a pointer gesture and restores the prior size", () => {
    const grid = createGrid();
    render(<ResizableGrid grid={grid} />);

    const handle = screen.getByRole("separator", { name: "Resize name column" });

    act(() => {
      fireEvent.pointerDown(handle, {
        button: 0,
        isPrimary: true,
        pointerId: 3,
        clientX: 100,
      });
      fireEvent.pointerMove(window, { pointerId: 3, clientX: 140, buttons: 1 });
      fireEvent.pointerCancel(window, { pointerId: 3, clientX: 140 });
    });

    expect(grid.getColumnWidth("name")).toBe(160);
    expect(grid.getSizingState().resize).toBeNull();
  });

  it("cancels a resize when the window loses focus", () => {
    const grid = createGrid();
    render(<ResizableGrid grid={grid} />);

    const handle = screen.getByRole("separator", { name: "Resize name column" });

    act(() => {
      fireEvent.pointerDown(handle, { button: 0, isPrimary: true, pointerId: 5, clientX: 100 });
      fireEvent.pointerMove(window, { pointerId: 5, clientX: 140, buttons: 1 });
      fireEvent.blur(window);
    });

    expect(grid.getColumnWidth("name")).toBe(160);
    expect(grid.getSizingState().resize).toBeNull();
  });

  it("cancels an active resize when the handle unmounts", () => {
    const grid = createGrid();
    const view = render(<ResizableGrid grid={grid} />);
    const handle = screen.getByRole("separator", { name: "Resize name column" });

    act(() => {
      fireEvent.pointerDown(handle, {
        button: 0,
        isPrimary: true,
        pointerId: 4,
        clientX: 100,
      });
      fireEvent.pointerMove(window, { pointerId: 4, clientX: 130, buttons: 1 });
    });

    expect(grid.getColumnWidth("name")).toBe(190);
    view.unmount();

    expect(grid.getColumnWidth("name")).toBe(160);
    expect(grid.getSizingState().resize).toBeNull();
  });

  it("does not change selection during pointer resizing", () => {
    const grid = createGrid();
    render(<ResizableGrid grid={grid} />);
    grid.selectCell({ rowId: 1, columnId: "name" });
    const state = grid.getState();
    const handle = screen.getByRole("separator", { name: "Resize name column" });

    act(() => {
      fireEvent.pointerDown(handle, {
        button: 0,
        isPrimary: true,
        pointerId: 5,
        clientX: 100,
      });
      fireEvent.pointerMove(window, { pointerId: 5, clientX: 160, buttons: 1 });
      fireEvent.pointerUp(window, { pointerId: 5, clientX: 160 });
    });

    expect(grid.getState()).toBe(state);
    expect(grid.getState().activeCell).toEqual({ rowId: 1, columnId: "name" });
    expect(grid.getState().selectedCell).toEqual({ rowId: 1, columnId: "name" });
  });

  it("supports keyboard resizing without a pointer session", () => {
    const grid = createGrid();
    render(<ResizableGrid grid={grid} />);

    const handle = screen.getByRole("separator", { name: "Resize name column" });

    fireEvent.keyDown(handle, { key: "ArrowRight" });
    expect(grid.getColumnWidth("name")).toBe(168);

    fireEvent.keyDown(handle, { key: "ArrowLeft", shiftKey: true });
    expect(grid.getColumnWidth("name")).toBe(144);
    expect(grid.getSizingState().resize).toBeNull();
  });

  it("rerenders only the affected column/row size subscribers", () => {
    const grid = createGrid();
    const nameRender = vi.fn();
    const roleRender = vi.fn();
    const row1Render = vi.fn();

    function NameProbe() {
      const size = useDataGridColumnSize(grid, "name");
      nameRender();
      return <span data-testid="name-width">{size.width}</span>;
    }

    function RoleProbe() {
      const size = useDataGridColumnSize(grid, "role");
      roleRender();
      return <span data-testid="role-width">{size.width}</span>;
    }

    function RowProbe() {
      const size = useDataGridRowSize(grid, 1);
      row1Render();
      return <span data-testid="row-height">{size.height}</span>;
    }

    render(
      <>
        <NameProbe />
        <RoleProbe />
        <RowProbe />
      </>,
    );

    const initialRoleRenders = roleRender.mock.calls.length;
    const initialRowRenders = row1Render.mock.calls.length;

    act(() => {
      grid.setColumnWidth("name", 200);
    });

    expect(screen.getByTestId("name-width").textContent).toBe("200");
    expect(roleRender).toHaveBeenCalledTimes(initialRoleRenders);
    expect(row1Render).toHaveBeenCalledTimes(initialRowRenders);

    act(() => {
      grid.setRowHeight(1, 50);
    });

    expect(screen.getByTestId("row-height").textContent).toBe("50");
    expect(roleRender).toHaveBeenCalledTimes(initialRoleRenders);
  });

  it("exposes the broad sizing snapshot and current session", () => {
    const grid = createGrid();

    function SizingProbe() {
      const sizing = useDataGridSizing(grid);
      return (
        <span data-testid="sizing-probe">
          {sizing.defaultColumnWidth}:{sizing.resize?.axis ?? "none"}
        </span>
      );
    }

    render(<SizingProbe />);

    expect(screen.getByTestId("sizing-probe").textContent).toBe("160:none");
  });
});

describe("React sizing persistence", () => {
  it("keeps committed sizes when a virtualized cell set unmounts and remounts", () => {
    const grid = createGrid();

    act(() => {
      grid.setColumnWidth("name", 205);
      grid.setRowHeight(1, 55);
    });

    const first = render(<ResizableGrid grid={grid} />);

    expect(
      screen.getByRole("separator", { name: "Resize name column" }).getAttribute("aria-valuenow"),
    ).toBe("205");
    expect(
      screen.getByRole("separator", { name: "Resize row 1" }).getAttribute("aria-valuenow"),
    ).toBe("55");

    first.unmount();

    render(<ResizableGrid grid={grid} />);

    expect(
      screen.getByRole("separator", { name: "Resize name column" }).getAttribute("aria-valuenow"),
    ).toBe("205");
    expect(
      screen.getByRole("separator", { name: "Resize row 1" }).getAttribute("aria-valuenow"),
    ).toBe("55");
  });
});

describe("Components sizing render state", () => {
  it("exposes width/height and resizing state through header/row render props", () => {
    const grid = createGrid();

    function RenderStateGrid() {
      return (
        <Grid instance={grid} as="table" aria-label="Sizing render state">
          <GridHeader as="thead">
            <GridHeaderRow as="tr">
              <GridColumnHeader<Row, number, string> as="th" columnId="name">
                {({ width, resizing }) => (
                  <span data-testid="header-size">
                    {width}:{String(resizing)}
                  </span>
                )}
              </GridColumnHeader>
            </GridHeaderRow>
          </GridHeader>
          <GridBody as="tbody">
            <GridRow<Row, number> as="tr" rowId={1}>
              {({ height, resizing }) => (
                <GridCell<Row, number, string> as="td" columnId="name">
                  <span data-testid="row-size">
                    {height}:{String(resizing)}
                  </span>
                </GridCell>
              )}
            </GridRow>
          </GridBody>
        </Grid>
      );
    }

    render(<RenderStateGrid />);

    expect(screen.getByTestId("header-size").textContent).toBe("160:false");
    expect(screen.getByTestId("row-size").textContent).toBe("36:false");

    act(() => {
      grid.startColumnResize("name");
    });

    expect(screen.getByTestId("header-size").textContent).toBe("160:true");
  });
});
