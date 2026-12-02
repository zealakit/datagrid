// @vitest-environment jsdom
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Grid, GridBody, GridCell, GridRow } from "../src/components/base/index.js";
import { createDataGrid } from "../src/grid/create-data-grid.js";
import { DataGridEditor } from "../src/components/base/data-grid-editor.js";
import { useDataGridCell } from "../src/state/hooks.js";
import { useDataGridKeyboard } from "../src/keyboard/keyboard.js";
import { useDataGridRangeSelection } from "../src/selection/range-selection.js";
import { useDataGridClipboard } from "../src/clipboard/clipboard.js";
import { useDataGridContainer } from "../src/a11y/a11y.js";
import { useDataGridView } from "../src/state/hooks.js";
import type {
  DataGrid,
  DataGridCapabilities,
  DataGridCellAddress,
  DataGridClipboardOperationResult,
  DataGridColumn,
} from "../src/types/index.js";
import { TextEditor } from "./support/render.js";

type Person = {
  id: number;
  name: string;
  role: string;
};

const rows: readonly Person[] = [
  { id: 1, name: "Ada", role: "Engineer" },
  { id: 2, name: "Grace", role: "Admiral" },
];

const columns: readonly DataGridColumn<Person, number, string>[] = [
  { id: "name", getValue: (row) => row.name, component: TextEditor },
  { id: "role", getValue: (row) => row.role, component: TextEditor },
];

function createCapabilityGrid(options?: {
  readonly capabilities?: DataGridCapabilities;
  readonly isCellEditable?: (context: { row: Person; rowId: number; columnId: string }) => boolean;
}): DataGrid<Person, number, string> {
  return createDataGrid<Person, number, string>({
    rows,
    columns,
    getRowId: (row) => row.id,
    commitEdit: (context) => {
      (context.row as unknown as Record<string, unknown>)[String(context.column.id)] =
        context.value;
    },
    commitCellChanges: (changes) => {
      for (const change of changes) {
        (change.row as unknown as Record<string, unknown>)[String(change.column.id)] = change.value;
      }
    },
    ...(options?.capabilities ? { capabilities: options.capabilities } : {}),
    ...(options?.isCellEditable ? { isCellEditable: options.isCellEditable } : {}),
  });
}

function CapabilityCell({
  grid,
  row,
  column,
}: {
  readonly grid: DataGrid<Person, number, string>;
  readonly row: Person;
  readonly column: DataGridColumn<Person, number, string>;
}): ReactElement {
  const cell = { rowId: row.id, columnId: column.id };
  const { editing, editable, cellProps } = useDataGridCell(grid, cell);

  return (
    <div
      {...cellProps}
      data-testid={`cap-cell-${row.id}-${column.id}`}
      data-editable={String(editable)}
      onClick={(event) => {
        grid.selectCell(cell);
        event.currentTarget.focus();
      }}
    >
      {editing ? <DataGridEditor grid={grid} cell={cell} /> : String(column.getValue(row))}
    </div>
  );
}

function CapabilityHarness({
  grid,
  onClipboardResult,
}: {
  readonly grid: DataGrid<Person, number, string>;
  readonly onClipboardResult?: (result: DataGridClipboardOperationResult<number, string>) => void;
}): ReactElement {
  const { rows: viewRows, columns: viewColumns } = useDataGridView(grid);
  const { gridProps } = useDataGridContainer(grid, {
    rowCount: viewRows.length,
    columnCount: viewColumns.length,
  });
  const onKeyDown = useDataGridKeyboard(grid);
  const { selectionProps } = useDataGridRangeSelection(grid);
  const { clipboardProps } = useDataGridClipboard(
    grid,
    onClipboardResult ? { onResult: onClipboardResult } : undefined,
  );

  return (
    <div
      {...gridProps}
      {...selectionProps}
      {...clipboardProps}
      aria-label="Capability grid"
      data-testid="cap-grid"
      onKeyDown={onKeyDown}
    >
      {viewRows.map((row) => (
        <div key={row.id}>
          {viewColumns.map((column) => (
            <CapabilityCell key={column.id} grid={grid} row={row} column={column} />
          ))}
        </div>
      ))}
    </div>
  );
}

type FakeClipboard = {
  readonly data: DataTransfer;
  readonly values: Map<string, string>;
};

function createFakeClipboard(): FakeClipboard {
  const values = new Map<string, string>();
  const data = {
    getData: (type: string) => values.get(type) ?? "",
    setData: (type: string, value: string) => values.set(type, value),
    clearData: () => values.clear(),
    get types() {
      return [...values.keys()];
    },
    items: [],
    files: [],
    setDragImage: () => undefined,
    dropEffect: "none",
    effectAllowed: "all",
  } as unknown as DataTransfer;

  return { data, values };
}

afterEach(cleanup);

describe("React capabilities", () => {
  it("exposes per-cell editability and aria-readonly", () => {
    const grid = createCapabilityGrid({
      isCellEditable: ({ rowId }) => rowId !== 2,
    });

    render(<CapabilityHarness grid={grid} />);

    expect(screen.getByTestId("cap-cell-1-name").getAttribute("data-editable")).toBe("true");
    expect(screen.getByTestId("cap-cell-1-name").hasAttribute("aria-readonly")).toBe(false);
    expect(screen.getByTestId("cap-cell-2-name").getAttribute("data-editable")).toBe("false");
    expect(screen.getByTestId("cap-cell-2-name").getAttribute("aria-readonly")).toBe("true");
    expect(grid.isCellEditable({ rowId: 2, columnId: "name" })).toBe(false);
    expect(grid.getCapabilities().editable).toBe(true);
  });

  it("renders a read-only grid without mounting editors but keeps selection and copy", async () => {
    const grid = createCapabilityGrid({ capabilities: { editable: false } });

    render(<CapabilityHarness grid={grid} />);

    const container = screen.getByRole("grid", { name: "Capability grid" });
    const cell = screen.getByTestId("cap-cell-1-name");

    expect(container.getAttribute("aria-readonly")).toBe("true");
    expect(cell.getAttribute("aria-readonly")).toBe("true");
    expect(cell.hasAttribute("aria-disabled")).toBe(false);

    fireEvent.click(cell);
    expect(grid.getState().activeCell).toEqual({ rowId: 1, columnId: "name" });

    fireEvent.keyDown(cell, { key: "F2" });
    expect(screen.queryByTestId("editor-input")).toBeNull();
    expect(grid.getState().editing).toBeNull();

    fireEvent.keyDown(cell, { key: "ArrowDown" });
    expect(grid.getState().activeCell).toEqual({ rowId: 2, columnId: "name" });

    expect(grid.copySelection()).toMatchObject({ status: "copied", text: "Grace" });
    await expect(grid.cutSelection()).resolves.toMatchObject({
      status: "failed",
      reason: "not-editable",
    });
    await expect(grid.pasteText("X")).resolves.toMatchObject({
      status: "failed",
      reason: "not-editable",
    });
    await expect(grid.clearSelectedCells()).resolves.toMatchObject({
      status: "failed",
      reason: "not-editable",
    });
  });

  it("does not mount an editor for a non-editable cell", () => {
    const grid = createCapabilityGrid({
      isCellEditable: ({ rowId }) => rowId !== 2,
    });

    render(<CapabilityHarness grid={grid} />);

    const cell = screen.getByTestId("cap-cell-2-name");
    fireEvent.click(cell);
    fireEvent.keyDown(cell, { key: "F2" });

    expect(grid.beginEdit({ rowId: 2, columnId: "name" })).toEqual({
      status: "not-editable",
      cell: { rowId: 2, columnId: "name" },
    });
    expect(screen.queryByTestId("editor-input")).toBeNull();
  });

  it("blocks keyboard editing but preserves navigation on a read-only grid", () => {
    const grid = createCapabilityGrid({ capabilities: { editable: false } });

    render(<CapabilityHarness grid={grid} />);

    const cell = screen.getByTestId("cap-cell-1-name");
    fireEvent.click(cell);

    expect(fireEvent.keyDown(cell, { key: "Enter" })).toBe(false);
    expect(grid.getState().editing).toBeNull();
    expect(fireEvent.keyDown(cell, { key: "a" })).toBe(false);
    expect(grid.getState().editing).toBeNull();
    expect(fireEvent.keyDown(cell, { key: "ArrowRight" })).toBe(false);
    expect(grid.getState().activeCell).toEqual({ rowId: 1, columnId: "role" });
  });

  it("does not select on pointer down when selectable is false", () => {
    const grid = createCapabilityGrid({ capabilities: { selectable: false } });

    render(<CapabilityHarness grid={grid} />);

    fireEvent.pointerDown(screen.getByTestId("cap-cell-1-name"), {
      button: 0,
      buttons: 1,
      isPrimary: true,
      pointerId: 1,
    });

    expect(grid.getState().activeCell).toBeNull();
    expect(grid.getState().range).toBeNull();
  });

  it("allows single pointer selection but not range drag when rangeSelectable is false", () => {
    const grid = createCapabilityGrid({ capabilities: { rangeSelectable: false } });

    render(<CapabilityHarness grid={grid} />);

    fireEvent.pointerDown(screen.getByTestId("cap-cell-1-name"), {
      button: 0,
      buttons: 1,
      isPrimary: true,
      pointerId: 1,
    });
    expect(grid.getState().activeCell).toEqual({ rowId: 1, columnId: "name" });

    fireEvent.pointerMove(screen.getByTestId("cap-cell-2-role"), {
      pointerId: 1,
      buttons: 1,
    });

    expect(grid.getState().range).toBeNull();
    expect(grid.getState().activeCell).toEqual({ rowId: 1, columnId: "name" });
  });

  it("does not attach Grid cut handlers when the cut capability is disabled", () => {
    const grid = createCapabilityGrid({
      capabilities: { clipboard: { cut: false } },
    });
    const onResult = vi.fn();

    render(
      <Grid instance={grid} aria-label="Cut disabled grid" onClipboardResult={onResult}>
        <GridBody>
          {rows.map((row) => (
            <GridRow key={row.id} rowId={row.id}>
              {columns.map((column) => (
                <GridCell key={column.id} columnId={column.id}>
                  {({ value }) => String(value)}
                </GridCell>
              ))}
            </GridRow>
          ))}
        </GridBody>
      </Grid>,
    );

    const clipboard = createFakeClipboard();

    fireEvent.cut(screen.getByRole("grid"), { clipboardData: clipboard.data });

    expect(onResult).not.toHaveBeenCalled();
    expect(clipboard.values.size).toBe(0);
  });

  it("reports a blocked cut on a read-only Grid without preventing default", () => {
    const grid = createCapabilityGrid({ capabilities: { editable: false } });
    const onResult = vi.fn();

    render(
      <Grid instance={grid} aria-label="Read-only Grid" onClipboardResult={onResult}>
        <GridBody>
          {rows.map((row) => (
            <GridRow key={row.id} rowId={row.id}>
              {columns.map((column) => (
                <GridCell key={column.id} columnId={column.id}>
                  {({ value }) => String(value)}
                </GridCell>
              ))}
            </GridRow>
          ))}
        </GridBody>
      </Grid>,
    );

    act(() => {
      grid.selectCell({ rowId: 1, columnId: "name" });
    });

    const clipboard = createFakeClipboard();
    const notPrevented = fireEvent.cut(screen.getByRole("grid"), {
      clipboardData: clipboard.data,
    });

    expect(notPrevented).toBe(true);
    expect(onResult).toHaveBeenCalledWith(
      expect.objectContaining({
        operation: "cut",
        status: "failed",
        reason: "not-editable",
      }),
    );
    expect(clipboard.values.size).toBe(0);
  });

  it("reflects a permission change after updateView", () => {
    const grid = createCapabilityGrid({
      isCellEditable: ({ row }) => row.role !== "Admin",
    });

    render(<CapabilityHarness grid={grid} />);

    expect(screen.getByTestId("cap-cell-1-name").hasAttribute("aria-readonly")).toBe(false);

    act(() => {
      grid.updateView({
        rows: [{ id: 1, name: "Ada", role: "Admin" }, rows[1]!],
      });
    });

    expect(screen.getByTestId("cap-cell-1-name").getAttribute("aria-readonly")).toBe("true");
    expect(grid.isCellEditable({ rowId: 1, columnId: "name" })).toBe(false);
  });

  it("keeps cell editability accurate for virtualized mounted cells", () => {
    const grid = createCapabilityGrid({
      capabilities: { editable: false },
    });
    const cell: DataGridCellAddress<number, string> = { rowId: 1, columnId: "name" };

    function Probe(): ReactElement {
      const result = useDataGridCell(grid, cell);

      return <span data-testid="probe-editable">{String(result.editable)}</span>;
    }

    render(<Probe />);

    expect(screen.getByTestId("probe-editable").textContent).toBe("false");
  });
});
