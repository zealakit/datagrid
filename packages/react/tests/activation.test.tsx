// @vitest-environment jsdom
import type { ReactElement } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  DataGridEditor,
  Grid,
  GridBody,
  GridCell,
  GridRow,
  getDataGridRowProps,
  useDataGridCell,
  useDataGridContainer,
  useDataGridKeyboard,
  useDataGridRangeSelection,
} from "../src/index.js";
import type { DataGrid, DataGridColumn } from "../src/types/index.js";
import { createTestGrid, type Person } from "./support/render.js";

const cellA = { rowId: 1, columnId: "name" };
const cellB = { rowId: 1, columnId: "role" };
const cellC = { rowId: 2, columnId: "name" };

afterEach(cleanup);

function ActivationCell({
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
    <div {...cellProps} data-testid={`activation-cell-${row.id}-${column.id}`}>
      {editing ? null : <span>{String(column.getValue(row))}</span>}
      {editing ? <DataGridEditor grid={grid} cell={cell} /> : null}
    </div>
  );
}

function ActivationHarness({
  grid,
}: {
  readonly grid: DataGrid<Person, number, string>;
}): ReactElement {
  const onKeyDown = useDataGridKeyboard(grid);
  const { gridProps } = useDataGridContainer(grid, {
    rowCount: grid.rows.length,
    columnCount: grid.columns.length,
  });
  const { selectionProps } = useDataGridRangeSelection(grid);

  return (
    <div
      {...gridProps}
      {...selectionProps}
      aria-label="Activation grid"
      data-testid="activation-grid"
      onKeyDown={onKeyDown}
    >
      {grid.rows.map((row, rowIndex) => (
        <div {...getDataGridRowProps({ rowIndex: rowIndex + 1 })} key={row.id}>
          {grid.columns.map((column) => (
            <ActivationCell key={String(column.id)} grid={grid} row={row} column={column} />
          ))}
        </div>
      ))}
    </div>
  );
}

function pointerDown(target: HTMLElement, options: Record<string, unknown> = {}): void {
  fireEvent.pointerDown(target, {
    pointerId: 1,
    button: 0,
    buttons: 1,
    isPrimary: true,
    ...options,
  });
}

function pointerUp(target: HTMLElement): void {
  fireEvent.pointerUp(target, { pointerId: 1, button: 0, buttons: 0 });
}

describe("cell activation mode", () => {
  it("defaults to single-click activation", () => {
    const { grid } = createTestGrid();

    render(<ActivationHarness grid={grid} />);

    pointerDown(screen.getByTestId("activation-cell-1-role"));
    pointerUp(screen.getByTestId("activation-cell-1-role"));

    expect(grid.getState().activeCell).toEqual(cellB);
    expect(grid.getState().range).toEqual({ anchor: cellB, focus: cellB });
    expect(document.activeElement).toBe(screen.getByTestId("activation-cell-1-role"));
  });

  it("supports explicit single-click and double-click modes", () => {
    const single = createTestGrid({ cellActivationMode: "single-click" });
    const double = createTestGrid({ cellActivationMode: "double-click" });

    expect(single.grid.getCellActivationMode()).toBe("single-click");
    expect(double.grid.getCellActivationMode()).toBe("double-click");
  });

  it("does not activate on the first click in double-click mode", () => {
    const { grid } = createTestGrid({ cellActivationMode: "double-click" });

    render(<ActivationHarness grid={grid} />);

    const target = screen.getByTestId("activation-cell-1-role");

    pointerDown(target);
    pointerUp(target);

    expect(grid.getState().activeCell).toBeNull();
    expect(grid.getState().range).toBeNull();
    expect(document.activeElement).not.toBe(target);
    expect(grid.getState().editing).toBeNull();
  });

  it("activates on native double-click without starting an edit", () => {
    const { grid } = createTestGrid({ cellActivationMode: "double-click" });

    render(<ActivationHarness grid={grid} />);

    const target = screen.getByTestId("activation-cell-1-role");

    fireEvent.doubleClick(target);

    expect(grid.getState().activeCell).toEqual(cellB);
    expect(grid.getState().selectedCell).toEqual(cellB);
    expect(grid.getState().range).toEqual({ anchor: cellB, focus: cellB });
    expect(grid.getState().editing).toBeNull();
    expect(document.activeElement).toBe(target);
  });

  it("clicking the active cell in double-click mode is state-neutral", () => {
    const { grid } = createTestGrid({ cellActivationMode: "double-click" });

    render(<ActivationHarness grid={grid} />);

    act(() => {
      grid.selectCell(cellA);
    });

    const before = grid.getState();
    let notifications = 0;
    const unsubscribe = grid.subscribe(() => {
      notifications += 1;
    });
    const target = screen.getByTestId("activation-cell-1-name");

    pointerDown(target);
    pointerUp(target);

    expect(grid.getState()).toBe(before);
    expect(notifications).toBe(0);

    fireEvent.doubleClick(target);

    expect(grid.getState()).toBe(before);
    expect(notifications).toBe(0);
    unsubscribe();
  });

  it("keeps keyboard navigation independent of pointer activation", async () => {
    const { grid } = createTestGrid({ cellActivationMode: "double-click" });

    render(<ActivationHarness grid={grid} />);

    act(() => {
      grid.selectCell(cellA);
    });

    fireEvent.keyDown(screen.getByTestId("activation-grid"), {
      key: "ArrowRight",
      bubbles: true,
      cancelable: true,
    });

    expect(grid.getState().activeCell).toEqual(cellB);
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByTestId("activation-cell-1-role"));
    });
  });

  it("supports immediate Shift+Click range extension in double-click mode", () => {
    const { grid } = createTestGrid({ cellActivationMode: "double-click" });

    render(<ActivationHarness grid={grid} />);

    act(() => {
      grid.selectCell(cellA);
    });

    pointerDown(screen.getByTestId("activation-cell-1-role"), { shiftKey: true });

    expect(grid.getState().range).toEqual({ anchor: cellA, focus: cellB });
    expect(grid.getState().activeCell).toEqual(cellB);
  });

  it("starts drag selection only when the pointer enters another cell", () => {
    const { grid } = createTestGrid({ cellActivationMode: "double-click" });

    render(<ActivationHarness grid={grid} />);

    const first = screen.getByTestId("activation-cell-1-name");
    const third = screen.getByTestId("activation-cell-2-name");

    pointerDown(first);

    expect(grid.getState().activeCell).toBeNull();

    fireEvent.pointerMove(third, { pointerId: 1, buttons: 1 });

    expect(grid.getState().range).toEqual({ anchor: cellA, focus: cellC });
    expect(grid.getState().activeCell).toEqual(cellC);

    pointerUp(third);

    expect(grid.getState().range).toEqual({ anchor: cellA, focus: cellC });
  });

  it("does not activate when the pointer is cancelled", () => {
    const { grid } = createTestGrid({ cellActivationMode: "double-click" });

    render(<ActivationHarness grid={grid} />);

    const target = screen.getByTestId("activation-cell-1-role");

    pointerDown(target);
    fireEvent.pointerCancel(target, { pointerId: 1 });

    expect(grid.getState().activeCell).toBeNull();
    expect(grid.getState().range).toBeNull();
  });

  it("wires double-click activation through the Grid components API", () => {
    const { grid } = createTestGrid({ cellActivationMode: "double-click" });

    render(
      <Grid instance={grid} as="div" aria-label="Component activation">
        <GridBody as="div">
          <GridRow as="div" rowId={1}>
            <GridCell as="div" columnId="name" data-testid="component-cell-name">
              Ada
            </GridCell>
            <GridCell as="div" columnId="role" data-testid="component-cell-role">
              Engineer
            </GridCell>
          </GridRow>
        </GridBody>
      </Grid>,
    );

    const target = screen.getByTestId("component-cell-role");

    fireEvent.doubleClick(target);

    expect(grid.getState().activeCell).toEqual(cellB);
    expect(document.activeElement).toBe(target);
  });

  it("ignores interactive content inside custom cells", () => {
    const { grid } = createTestGrid({ cellActivationMode: "double-click" });

    function InteractiveCell(): ReactElement {
      const { cellProps } = useDataGridCell(grid, cellB);

      return (
        <div {...cellProps} data-testid="activation-cell-1-role">
          <button type="button">Action</button>
        </div>
      );
    }

    function InteractiveHarness(): ReactElement {
      const { gridProps } = useDataGridContainer(grid, { rowCount: 2, columnCount: 2 });

      return (
        <div {...gridProps}>
          <InteractiveCell />
        </div>
      );
    }

    render(<InteractiveHarness />);

    const button = screen.getByRole("button", { name: "Action" });

    pointerDown(button);
    fireEvent.doubleClick(button);

    expect(grid.getState().activeCell).toBeNull();
  });
});
