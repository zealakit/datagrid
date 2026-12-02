// @vitest-environment jsdom
import type { ReactElement } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import {
  DataGridEditor,
  getDataGridRowProps,
  useDataGridCell,
  useDataGridContainer,
  useDataGridKeyboard,
  useDataGridRange,
  useDataGridRangeSelection,
} from "../src/index.js";
import type { DataGrid, DataGridCellAddress, DataGridColumn } from "../src/types/index.js";
import { createTestGrid, GridHarness, type Person } from "./support/render.js";

const cellA: DataGridCellAddress<number, string> = {
  rowId: 1,
  columnId: "name",
};
const cellB: DataGridCellAddress<number, string> = {
  rowId: 1,
  columnId: "role",
};
const cellC: DataGridCellAddress<number, string> = {
  rowId: 2,
  columnId: "name",
};
const cellD: DataGridCellAddress<number, string> = {
  rowId: 2,
  columnId: "role",
};

afterEach(cleanup);

function PointerCell({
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
      data-testid={`pointer-cell-${row.id}-${column.id}`}
      style={{ width: 80, height: 24 }}
    >
      {editing ? null : <span>{String(column.getValue(row))}</span>}
      {editing ? <DataGridEditor grid={grid} cell={cell} /> : null}
    </div>
  );
}

function PointerHarness({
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
      aria-label="Pointer range grid"
      data-testid="pointer-grid"
      onKeyDown={onKeyDown}
    >
      {grid.rows.map((row, rowIndex) => (
        <div {...getDataGridRowProps({ rowIndex: rowIndex + 1 })} key={row.id}>
          {grid.columns.map((column) => (
            <PointerCell key={String(column.id)} grid={grid} row={row} column={column} />
          ))}
        </div>
      ))}
    </div>
  );
}

describe("React range selection", () => {
  it("subscribes to range changes without rerendering for active-only changes", () => {
    const { grid } = createTestGrid();
    let renders = 0;
    const { result } = renderHook(() => {
      renders += 1;
      return useDataGridRange(grid);
    });

    expect(result.current).toBeNull();
    expect(renders).toBe(1);

    act(() => {
      grid.selectCell(cellA);
    });

    expect(renders).toBe(1);

    act(() => {
      grid.setRange(cellA, cellB);
    });

    expect(renders).toBe(2);
    expect(result.current).toEqual({
      anchor: cellA,
      focus: cellB,
      rowStart: 1,
      rowEnd: 1,
      columnStart: "name",
      columnEnd: "role",
      rowDirection: "none",
      columnDirection: "forward",
    });

    act(() => {
      grid.collapseRange();
    });

    expect(renders).toBe(3);
    expect(result.current).toBeNull();
  });

  it("exposes selected state for every cell in the range", () => {
    const { grid } = createTestGrid();

    render(<GridHarness grid={grid} />);

    act(() => {
      grid.setRange(cellA, cellD);
    });

    for (const testId of ["cell-1-name", "cell-1-role", "cell-2-name", "cell-2-role"]) {
      expect(screen.getByTestId(testId).getAttribute("aria-selected")).toBe("true");
    }

    expect(screen.getByTestId("cell-1-name").getAttribute("tabindex")).toBe("-1");
    expect(screen.getByTestId("cell-2-role").getAttribute("tabindex")).toBe("0");
    expect(
      screen.getByRole("grid", { name: "Test grid" }).getAttribute("aria-multiselectable"),
    ).toBe("true");
  });

  it("does not rerender a cell outside a changed range", () => {
    const { grid } = createTestGrid();
    const renders = new Map<string, number>();

    function Probe({
      cell,
      label,
    }: {
      readonly cell: DataGridCellAddress<number, string>;
      readonly label: string;
    }) {
      renders.set(label, (renders.get(label) ?? 0) + 1);
      const state = useDataGridCell(grid, cell);

      return (
        <div {...state.cellProps} data-testid={label}>
          {String(state.selected)}
        </div>
      );
    }

    render(
      <>
        <Probe cell={cellA} label="range-a" />
        <Probe cell={cellB} label="range-b" />
        <Probe cell={cellC} label="range-c" />
        <Probe cell={cellD} label="range-d" />
      </>,
    );

    act(() => {
      grid.setRange(cellA, cellB);
    });

    expect(renders.get("range-a")).toBe(2);
    expect(renders.get("range-b")).toBe(2);
    expect(renders.get("range-c")).toBe(1);
    expect(renders.get("range-d")).toBe(1);

    act(() => {
      grid.extendRange(cellD);
    });

    // The anchor stays selected but its bottom edge flipped, so it rerenders once more.
    expect(renders.get("range-a")).toBe(3);
    expect(renders.get("range-b")).toBe(3);
    expect(renders.get("range-c")).toBe(2);
    expect(renders.get("range-d")).toBe(2);
  });

  it("exposes range edges, anchor and CSS data attributes", () => {
    const { grid } = createTestGrid();

    function Probe({ cell, label }: { cell: DataGridCellAddress<number, string>; label: string }) {
      const state = useDataGridCell(grid, cell);

      return (
        <div
          {...state.cellProps}
          data-testid={label}
          data-in-range={String(state.inRange)}
          data-selected-cell={String(state.isSelectedCell)}
        />
      );
    }

    render(
      <>
        <Probe cell={cellA} label="e-a" />
        <Probe cell={cellB} label="e-b" />
        <Probe cell={cellC} label="e-c" />
      </>,
    );
    act(() => {
      grid.setRange(cellA, cellB);
    });

    expect(screen.getByTestId("e-a").getAttribute("data-range-edge")).toBe("top bottom left");
    expect(screen.getByTestId("e-a").hasAttribute("data-range-anchor")).toBe(true);
    expect(screen.getByTestId("e-b").getAttribute("data-range-edge")).toBe("top right bottom");
    expect(screen.getByTestId("e-b").hasAttribute("data-range-anchor")).toBe(false);
    expect(screen.getByTestId("e-c").hasAttribute("data-range-edge")).toBe(false);
    expect(screen.getByTestId("e-c").getAttribute("data-in-range")).toBe("false");
  });

  it("ends a pointer drag when the window loses focus", () => {
    const { grid } = createTestGrid();

    render(<PointerHarness grid={grid} />);

    const first = screen.getByTestId("pointer-cell-1-name");
    const third = screen.getByTestId("pointer-cell-2-name");

    fireEvent.pointerDown(first, { pointerId: 1, button: 0, buttons: 1, isPrimary: true });
    fireEvent.pointerMove(third, { pointerId: 1, buttons: 1 });

    const extended = grid.getState().range;

    fireEvent.blur(window);
    fireEvent.pointerMove(screen.getByTestId("pointer-cell-2-role"), { pointerId: 1, buttons: 1 });

    expect(grid.getState().range).toEqual(extended);
  });

  it("supports pointer drag selection and cleans up the drag", () => {
    const { grid } = createTestGrid();

    render(<PointerHarness grid={grid} />);

    const first = screen.getByTestId("pointer-cell-1-name");
    const third = screen.getByTestId("pointer-cell-2-name");
    const fourth = screen.getByTestId("pointer-cell-2-role");

    fireEvent.pointerDown(first, {
      pointerId: 1,
      button: 0,
      buttons: 1,
      isPrimary: true,
    });
    fireEvent.pointerMove(third, {
      pointerId: 1,
      buttons: 1,
    });
    fireEvent.pointerMove(fourth, {
      pointerId: 1,
      buttons: 1,
    });
    fireEvent.pointerUp(fourth, {
      pointerId: 1,
      button: 0,
      buttons: 0,
    });

    expect(grid.getState().range).toEqual({
      anchor: cellA,
      focus: cellD,
    });
    expect(grid.getState().activeCell).toEqual(cellD);
    expect(screen.getByTestId("pointer-cell-1-role").getAttribute("aria-selected")).toBe("true");
    expect(screen.getByTestId("pointer-cell-2-role").getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(fourth);

    fireEvent.pointerMove(screen.getByTestId("pointer-cell-2-role"), {
      pointerId: 1,
      buttons: 1,
    });

    expect(grid.getState().range).toEqual({
      anchor: cellA,
      focus: cellD,
    });
  });

  it("does not start pointer selection on an editor input", async () => {
    const { grid } = createTestGrid();

    render(<PointerHarness grid={grid} />);

    act(() => {
      grid.beginEdit(cellA);
    });

    const input = await screen.findByTestId("editor-input");
    const before = grid.getRange();

    fireEvent.pointerDown(input, {
      pointerId: 2,
      button: 0,
      buttons: 1,
      isPrimary: true,
    });

    expect(grid.getRange()).toEqual(before);
    expect(grid.getState().editing?.cell).toEqual(cellA);
  });

  it("cleans up pointer listeners on unmount", () => {
    const { grid } = createTestGrid();
    const view = render(<PointerHarness grid={grid} />);

    fireEvent.pointerDown(screen.getByTestId("pointer-cell-1-name"), {
      pointerId: 3,
      button: 0,
      buttons: 1,
      isPrimary: true,
    });

    expect(grid.getRange()).not.toBeNull();

    view.unmount();

    expect(() => {
      fireEvent.pointerMove(document.body, {
        pointerId: 3,
        buttons: 1,
      });
    }).not.toThrow();
    expect(grid.getState().range).toEqual({
      anchor: cellA,
      focus: cellA,
    });
  });
});

describe("Shift+Click range extension", () => {
  it("extends from the existing anchor on Shift+Click and keeps normal click behavior", () => {
    const { grid } = createTestGrid();

    render(<PointerHarness grid={grid} />);

    const first = screen.getByTestId("pointer-cell-1-name");
    const secondColumn = screen.getByTestId("pointer-cell-1-role");
    const last = screen.getByTestId("pointer-cell-2-role");

    fireEvent.pointerDown(first, {
      pointerId: 10,
      button: 0,
      buttons: 1,
      isPrimary: true,
    });

    expect(grid.getState().range).toEqual({ anchor: cellA, focus: cellA });

    fireEvent.pointerDown(last, {
      pointerId: 11,
      button: 0,
      buttons: 1,
      isPrimary: true,
      shiftKey: true,
    });

    expect(grid.getState().range).toEqual({ anchor: cellA, focus: cellD });
    expect(grid.getState().activeCell).toEqual(cellD);

    fireEvent.pointerDown(screen.getByTestId("pointer-cell-2-name"), {
      pointerId: 12,
      button: 0,
      buttons: 1,
      isPrimary: true,
      shiftKey: true,
    });

    expect(grid.getState().range).toEqual({ anchor: cellA, focus: cellC });

    fireEvent.pointerDown(secondColumn, {
      pointerId: 13,
      button: 0,
      buttons: 1,
      isPrimary: true,
    });

    expect(grid.getState().range).toEqual({ anchor: cellB, focus: cellB });
  });

  it("preserves an existing range anchor across Shift+Click", () => {
    const { grid } = createTestGrid();

    render(<PointerHarness grid={grid} />);

    act(() => {
      grid.setRange(cellC, cellD);
    });

    fireEvent.pointerDown(screen.getByTestId("pointer-cell-1-name"), {
      pointerId: 14,
      button: 0,
      buttons: 1,
      isPrimary: true,
      shiftKey: true,
    });

    expect(grid.getState().range).toEqual({ anchor: cellC, focus: cellA });
    expect(grid.getState().activeCell).toEqual(cellA);
  });
});
