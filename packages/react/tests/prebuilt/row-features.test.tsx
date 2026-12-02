// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DataGrid,
  createDataGrid,
  getDataGridRowDragHandleProps,
  rows as rowsModule,
  useDataGridPinnedRowOffsets,
  useDataGridRowDragState,
  useDataGridRows,
} from "../../src/index.js";
import type { DataGridColumns, DataGridRowOp } from "../../src/index.js";

afterEach(cleanup);

type Item = { id: number; name: string };

const items: Item[] = [1, 2, 3, 4].map((id) => ({ id, name: `n${id}` }));
const columns = [
  { id: "name", header: "Name", accessorKey: "name" },
] satisfies DataGridColumns<Item>;

function checkboxes(): HTMLInputElement[] {
  return screen.getAllByRole("checkbox") as HTMLInputElement[];
}

describe("Prebuilt row selection", () => {
  it("adds a checkbox column, offsets aria-colindex, selects all and shows indeterminate", () => {
    render(
      <DataGrid
        rows={items}
        columns={columns}
        getRowId={(row) => row.id}
        features={{ rowSelection: true }}
        aria-label="Items"
      />,
    );

    const [all, ...rowBoxes] = checkboxes();

    expect(rowBoxes).toHaveLength(4);
    expect(screen.getAllByRole("gridcell")[1]?.getAttribute("aria-colindex")).toBe("2");
    fireEvent.click(rowBoxes[0] as HTMLElement);
    expect(rowBoxes[0]?.checked).toBe(true);
    expect(all?.indeterminate).toBe(true);
    fireEvent.click(all as HTMLElement);
    expect(checkboxes().every((box) => box.checked)).toBe(true);
    fireEvent.click(all as HTMLElement);
    expect(checkboxes().some((box) => box.checked)).toBe(false);
  });

  it("checks a range with shift+click and re-renders no row for a toggle", () => {
    const rowProps = vi.fn(() => ({}));

    render(
      <DataGrid
        rows={items}
        columns={columns}
        getRowId={(row) => row.id}
        rowProps={rowProps}
        features={{ rowSelection: "multiple" }}
        aria-label="Items"
      />,
    );

    const boxes = () => checkboxes().slice(1);

    fireEvent.click(boxes()[0] as HTMLElement);

    const before = rowProps.mock.calls.length;

    fireEvent.click(boxes()[1] as HTMLElement);
    expect(rowProps.mock.calls.length).toBe(before);
    fireEvent.click(boxes()[3] as HTMLElement, { shiftKey: true });
    expect(boxes().map((box) => box.checked)).toEqual([true, true, true, true]);
  });

  it("supports single mode without a select-all checkbox", () => {
    render(
      <DataGrid
        rows={items}
        columns={columns}
        getRowId={(row) => row.id}
        features={{ rowSelection: "single" }}
        aria-label="Items"
      />,
    );

    const boxes = checkboxes();

    expect(boxes).toHaveLength(4);
    fireEvent.click(boxes[0] as HTMLElement);
    fireEvent.click(boxes[1] as HTMLElement);
    expect(checkboxes().map((box) => box.checked)).toEqual([false, true, false, false]);
  });
});

describe("Prebuilt detail and pinned rows", () => {
  it("expands a detail panel linked by aria-controls", () => {
    render(
      <DataGrid
        rows={items}
        columns={columns}
        getRowId={(row) => row.id}
        features={{
          rowDetail: {
            render: (row: Item) => <p>detail {row.name}</p>,
            canExpand: (row: Item) => row.id !== 2,
          },
        }}
        aria-label="Items"
      />,
    );

    const toggles = screen.getAllByRole("button", { name: "Expand row" });

    expect(toggles).toHaveLength(3);

    fireEvent.click(toggles[0] as HTMLElement);

    const button = screen.getByRole("button", { name: "Collapse row" });
    const panel = screen.getByText("detail n1").closest("td") as HTMLElement;

    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(button.getAttribute("aria-controls")).toBe(panel.id);
    fireEvent.click(button);
    expect(screen.queryByText("detail n1")).toBeNull();
  });

  it("orders pinned rows at the ends and marks them sticky", () => {
    render(
      <DataGrid
        rows={items}
        columns={columns}
        getRowId={(row) => row.id}
        features={{ pinnedRows: { top: [3], bottom: [1] } }}
        aria-label="Items"
      />,
    );

    const order = screen
      .getAllByRole("row")
      .slice(1)
      .map((row) => row.getAttribute("data-row-id"));

    expect(order).toEqual(["3", "2", "4", "1"]);
    expect(
      screen
        .getAllByRole("row")
        .filter((row) => row.hasAttribute("data-pinned-row"))
        .map((row) => row.getAttribute("data-pinned-row")),
    ).toEqual(["top", "bottom"]);
  });
});

describe("row operations", () => {
  function Harness({ onOps }: { onOps: (ops: readonly DataGridRowOp<Item, number>[]) => void }) {
    return (
      <DataGrid
        rows={items}
        columns={columns}
        getRowId={(row) => row.id}
        features={{
          rowOperations: { commitRowChanges: onOps as never, reorder: true, dragLabel: "Drag" },
        }}
        aria-label="Items"
      />
    );
  }

  it("moves a row with Alt+Shift+Arrow on its drag handle", async () => {
    const onOps = vi.fn();

    render(<Harness onOps={onOps} />);

    const handles = screen.getAllByRole("button", { name: "Drag" });

    await act(async () => {
      fireEvent.keyDown(handles[1] as HTMLElement, {
        key: "ArrowDown",
        altKey: true,
        shiftKey: true,
      });
    });
    expect(onOps).toHaveBeenCalledWith([{ type: "move", ids: [2], placement: { after: 3 } }]);
  });
});

describe("row hooks", () => {
  function setup(commit?: (ops: readonly DataGridRowOp<Item, number>[]) => void) {
    return createDataGrid({
      rows: items,
      columns: columns as never,
      getRowId: (row: Item) => row.id,
      modules: [rowsModule<Item, number>({ ...(commit ? { commitRowChanges: commit } : {}) })],
    });
  }

  it("cancels a row drag without moving and cleans up listeners", () => {
    const commit = vi.fn();
    const grid = setup(commit);
    const remove = vi.spyOn(window, "removeEventListener");
    const props = getDataGridRowDragHandleProps(grid, 1);

    props.onPointerDown({ button: 0, isPrimary: true, clientX: 0, clientY: 0 } as never);
    window.dispatchEvent(new Event("blur"));
    expect(remove.mock.calls.map((call) => call[0])).toEqual(
      expect.arrayContaining(["pointermove", "pointerup", "pointercancel", "blur"]),
    );
    expect(commit).not.toHaveBeenCalled();
    remove.mockRestore();
    grid.dispose();
  });

  it("drags a row over another and publishes the drop target", async () => {
    const commit = vi.fn();
    const grid = setup(commit);
    const seen: unknown[] = [];

    function Probe() {
      seen.push(useDataGridRowDragState(grid));

      return (
        <>
          <span data-row-drag-id="1" />
          <span data-row-drag-id="3" />
        </>
      );
    }

    render(<Probe />);
    getDataGridRowDragHandleProps(grid, 3);

    const props = getDataGridRowDragHandleProps(grid, 1);
    const target = document.querySelector('[data-row-drag-id="3"]') as HTMLElement;

    Object.defineProperty(document, "elementFromPoint", {
      value: () => target,
      configurable: true,
    });
    props.onPointerDown({ button: 0, isPrimary: true, clientX: 0, clientY: 0 } as never);
    act(() => {
      window.dispatchEvent(new MouseEvent("pointermove", { clientX: 0, clientY: 40 }));
    });
    expect(seen.at(-1)).toMatchObject({ rowId: 1, overRowId: 3 });
    await act(async () => {
      window.dispatchEvent(new MouseEvent("pointerup"));
    });
    expect(seen.at(-1)).toBeNull();
    expect(commit).toHaveBeenCalledTimes(1);
    grid.dispose();
  });

  it("exposes summary, commands and pinned offsets", async () => {
    const grid = setup(() => {});
    let rowsResult: ReturnType<typeof useDataGridRows> | undefined;
    let offsets: ReturnType<typeof useDataGridPinnedRowOffsets> | undefined;

    function Probe() {
      rowsResult = useDataGridRows(grid);
      offsets = useDataGridPinnedRowOffsets(grid, { defaultRowHeight: 30, topOffset: 10 });

      return null;
    }

    render(<Probe />);
    act(() => {
      rowsResult?.pinRow(2, "top");
      rowsResult?.selectAllRows();
    });
    expect(rowsResult?.summary).toEqual({ checked: 4, total: 4 });
    expect(offsets?.getStyle(2)).toMatchObject({ position: "sticky", top: 10 });
    act(() => {
      rowsResult?.pinRow(4, "bottom");
    });
    expect(offsets?.getStyle(4)).toMatchObject({ position: "sticky", bottom: 0 });
    expect(offsets?.getStyle(1)).toBeUndefined();
    await act(async () => {
      await rowsResult?.deleteRows("selected");
    });
    expect(() => within(document.body)).not.toThrow();
    grid.dispose();
  });

  it("throws a helpful error without the module", () => {
    const grid = createDataGrid({
      rows: items,
      columns: columns as never,
      getRowId: (row: Item) => row.id,
    });

    function Probe() {
      useDataGridRows(grid);

      return null;
    }

    const spy = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => render(<Probe />)).toThrow(/"rows" module is not installed/);
    spy.mockRestore();
    grid.dispose();
  });
});
