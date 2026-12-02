// @vitest-environment jsdom
import type { ReactElement } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  getDataGridColumnHeaderProps,
  getDataGridRowProps,
  useDataGridContainer,
} from "../src/a11y/a11y.js";
import { DataGridEditor } from "../src/components/base/data-grid-editor.js";
import { useDataGridCell } from "../src/state/hooks.js";
import { useDataGridKeyboard } from "../src/keyboard/keyboard.js";
import type {
  DataGrid,
  DataGridCellAddress,
  DataGridEditValidationResult,
} from "../src/types/index.js";
import { createTestGrid, GridHarness, type Person } from "./support/render.js";

const cellA: DataGridCellAddress<number, string> = {
  rowId: 1,
  columnId: "name",
};

afterEach(cleanup);

describe("grid accessibility utilities", () => {
  it("emits only supplied row and column positions", () => {
    expect(getDataGridRowProps()).toEqual({ role: "row" });
    expect(getDataGridRowProps({ rowIndex: 2 })).toEqual({
      role: "row",
      "aria-rowindex": 2,
    });
    expect(getDataGridRowProps({ rowIndex: 0 })).toEqual({ role: "row" });
    expect(getDataGridRowProps({ rowIndex: 1.5 })).toEqual({ role: "row" });

    expect(getDataGridColumnHeaderProps()).toEqual({
      role: "columnheader",
    });
    expect(getDataGridColumnHeaderProps({ columnIndex: 2 })).toEqual({
      role: "columnheader",
      "aria-colindex": 2,
    });
    expect(getDataGridColumnHeaderProps({ columnIndex: 0 })).toEqual({ role: "columnheader" });
  });

  it("exposes grid roles, counts, roving tabindex, and stable cell IDs", () => {
    const { grid } = createTestGrid();

    render(<GridHarness grid={grid} />);

    const container = screen.getByRole("grid", { name: "Test grid" });

    expect(container.getAttribute("aria-rowcount")).toBe("2");
    expect(container.getAttribute("aria-colcount")).toBe("2");
    expect(container.getAttribute("aria-multiselectable")).toBe("true");
    expect(container.getAttribute("tabindex")).toBe("0");
    expect(container.hasAttribute("aria-activedescendant")).toBe(false);

    const firstCell = screen.getByTestId("cell-1-name");
    const secondCell = screen.getByTestId("cell-1-role");
    const firstId = firstCell.id;

    expect(firstCell.getAttribute("role")).toBe("gridcell");
    expect(firstCell.getAttribute("aria-selected")).toBe("false");
    expect(firstCell.getAttribute("tabindex")).toBe("-1");
    expect(secondCell.getAttribute("role")).toBe("gridcell");
    expect(firstId.length).toBeGreaterThan(0);
    expect(secondCell.id).not.toBe(firstId);

    act(() => {
      grid.selectCell(cellA);
    });

    expect(screen.getByTestId("cell-1-name").id).toBe(firstId);
    expect(screen.getByTestId("cell-1-name").getAttribute("aria-selected")).toBe("true");
    expect(screen.getByTestId("cell-1-name").getAttribute("tabindex")).toBe("0");
    expect(screen.getByTestId("cell-1-role").getAttribute("tabindex")).toBe("-1");
    expect(container.getAttribute("tabindex")).toBe("-1");
    expect(grid.getState().activeCell).toEqual(cellA);
  });

  it("enters the grid from the container without stealing Tab", () => {
    const { grid } = createTestGrid();

    render(<GridHarness grid={grid} />);

    const container = screen.getByRole("grid", { name: "Test grid" });

    container.focus();

    expect(grid.getState().activeCell).toBeNull();
    expect(fireEvent.keyDown(container, { key: "Tab" })).toBe(true);
    expect(grid.getState().activeCell).toBeNull();

    expect(fireEvent.keyDown(container, { key: "ArrowDown" })).toBe(false);
    expect(grid.getState().activeCell).toEqual({ rowId: 1, columnId: "name" });
    expect(document.activeElement).toBe(screen.getByTestId("cell-1-name"));
    expect(container.getAttribute("tabindex")).toBe("-1");
    expect(screen.getByTestId("cell-1-name").getAttribute("tabindex")).toBe("0");
  });

  it("keeps a single cell tab stop and no container tab stop once active", () => {
    const { grid } = createTestGrid();

    render(<GridHarness grid={grid} />);

    act(() => {
      grid.selectCell(cellA);
    });

    const tabStops = Array.from(document.querySelectorAll('[tabindex="0"]'));

    expect(tabStops).toHaveLength(1);
    expect(tabStops[0]).toBe(screen.getByTestId("cell-1-name"));
  });

  it("does not emit disabled or read-only attributes without a capability model", () => {
    const { grid } = createTestGrid();

    render(<GridHarness grid={grid} />);

    const container = screen.getByRole("grid", { name: "Test grid" });
    const cell = screen.getByTestId("cell-1-name");

    expect(container.hasAttribute("aria-readonly")).toBe(false);
    expect(container.hasAttribute("aria-disabled")).toBe(false);
    expect(cell.hasAttribute("aria-readonly")).toBe(false);
    expect(cell.hasAttribute("aria-disabled")).toBe(false);
  });

  it("moves focus to the container when a focused cell unmounts", async () => {
    const { grid } = createTestGrid();

    function Harness({ showCell }: { readonly showCell: boolean }): ReactElement {
      const { gridProps } = useDataGridContainer(grid, {
        rowCount: 2,
        columnCount: 2,
      });
      const onKeyDown = useDataGridKeyboard(grid);

      return (
        <div
          {...gridProps}
          aria-label="Fallback grid"
          data-testid="fallback-grid"
          onKeyDown={onKeyDown}
        >
          {showCell ? <AccessibleCell grid={grid} cell={cellA} /> : null}
        </div>
      );
    }

    const view = render(<Harness showCell />);
    const cell = screen.getByTestId("a11y-cell");

    act(() => {
      grid.selectCell(cellA);
    });
    cell.focus();

    expect(document.activeElement).toBe(cell);

    view.rerender(<Harness showCell={false} />);

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByTestId("fallback-grid"));
    });
    expect(grid.getState().activeCell).toEqual(cellA);
  });

  it("moves focus to the container when a focused editor unmounts", async () => {
    const { grid } = createTestGrid();

    function Harness({ showCell }: { readonly showCell: boolean }): ReactElement {
      const { gridProps } = useDataGridContainer(grid, {
        rowCount: 2,
        columnCount: 2,
      });
      const onKeyDown = useDataGridKeyboard(grid);

      return (
        <div
          {...gridProps}
          aria-label="Editor fallback grid"
          data-testid="editor-fallback-grid"
          onKeyDown={onKeyDown}
        >
          {showCell ? <AccessibleCell grid={grid} cell={cellA} /> : null}
        </div>
      );
    }

    const view = render(<Harness showCell />);

    act(() => {
      grid.beginEdit(cellA);
    });

    const input = await screen.findByTestId("editor-input");

    expect(document.activeElement).toBe(input);

    view.rerender(<Harness showCell={false} />);

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByTestId("editor-fallback-grid"));
    });
    expect(grid.getState().editing?.cell).toEqual(cellA);
  });

  it("associates editor validation errors with the input", async () => {
    const { grid } = createTestGrid({
      validateEdit: (context) =>
        String(context.value).trim()
          ? { valid: true }
          : { valid: false, error: "Name is required" },
    });

    render(<GridHarness grid={grid} />);

    fireEvent.click(screen.getByTestId("cell-1-name"));
    fireEvent.keyDown(screen.getByTestId("grid"), { key: "F2" });

    const input = (await screen.findByTestId("editor-input")) as HTMLInputElement;

    expect(input.getAttribute("aria-label")).toBe("Edit cell");
    expect(input.getAttribute("aria-invalid")).toBe("false");
    expect(input.hasAttribute("aria-busy")).toBe(false);
    expect(input.hasAttribute("aria-describedby")).toBe(false);

    fireEvent.change(input, { target: { value: "" } });
    fireEvent.click(screen.getByTestId("editor-save"));

    const error = await screen.findByRole("alert");

    await waitFor(() => {
      expect(input.getAttribute("aria-invalid")).toBe("true");
    });
    expect(input.getAttribute("aria-busy")).toBeNull();

    const describedBy = input.getAttribute("aria-describedby");

    expect(describedBy).toBe(error.id);
    expect(describedBy).not.toBeNull();
    expect(document.getElementById(describedBy ?? "")).toBe(error);
    expect(error.getAttribute("role")).toBe("alert");
  });

  it("exposes busy and invalid state while async validation runs", async () => {
    let resolveValidation: ((result: DataGridEditValidationResult) => void) | undefined;
    const validation = new Promise<DataGridEditValidationResult>((resolve) => {
      resolveValidation = resolve;
    });
    const { grid } = createTestGrid({
      validateEdit: () => validation,
    });

    render(<GridHarness grid={grid} />);

    fireEvent.click(screen.getByTestId("cell-1-name"));
    fireEvent.keyDown(screen.getByTestId("grid"), { key: "F2" });

    const input = (await screen.findByTestId("editor-input")) as HTMLInputElement;

    fireEvent.change(input, { target: { value: "Changed" } });
    fireEvent.click(screen.getByTestId("editor-save"));

    await waitFor(() => {
      expect(input.getAttribute("aria-busy")).toBe("true");
    });

    resolveValidation?.({ valid: false, error: "Still invalid" });

    const error = await screen.findByRole("alert");

    await waitFor(() => {
      expect(input.getAttribute("aria-invalid")).toBe("true");
    });
    expect(input.getAttribute("aria-busy")).toBeNull();
    expect(input.getAttribute("aria-describedby")).toBe(error.id);
  });

  it("keeps cell IDs stable across unrelated state updates", () => {
    const { grid } = createTestGrid();

    render(<GridHarness grid={grid} />);

    const id = screen.getByTestId("cell-2-role").id;

    act(() => {
      grid.selectCell(cellA);
    });

    expect(screen.getByTestId("cell-2-role").id).toBe(id);
  });
});

function AccessibleCell({
  grid,
  cell,
}: {
  readonly grid: DataGrid<Person, number, string>;
  readonly cell: DataGridCellAddress<number, string>;
}): ReactElement {
  const { cellProps } = useDataGridCell(grid, cell);

  return (
    <div {...cellProps} data-testid="a11y-cell">
      <DataGridEditor grid={grid} cell={cell} />
    </div>
  );
}
