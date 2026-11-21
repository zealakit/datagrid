// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DataGrid,
  columnLayout,
  createDataGrid,
  useDataGridColumnLayout,
  getDataGridColumnDragProps,
  useDataGridColumnDragState,
  useDataGridColumnVisibility,
  useDataGridContainerWidth,
  useDataGridHeaderRows,
  useDataGridPinnedOffsets,
} from "../../src/index.js";
import type { DataGridColumns } from "../../src/index.js";

afterEach(cleanup);

type Person = { id: number; a: string; b: string; c: string };

const people: Person[] = [
  { id: 1, a: "a1", b: "b1", c: "c1" },
  { id: 2, a: "a2", b: "b2", c: "c2" },
];

const columns = [
  { id: "a", header: "A", accessorKey: "a" },
  { id: "b", header: "B", accessorKey: "b" },
  { id: "c", header: "C", accessorKey: "c" },
] satisfies DataGridColumns<Person>;

function headerLabels(): string[] {
  return screen.getAllByRole("columnheader").map((cell) => cell.textContent ?? "");
}

describe("Prebuilt column layout", () => {
  it("hides, orders and pins columns", () => {
    render(
      <DataGrid
        rows={people}
        columns={columns}
        getRowId={(row) => row.id}
        features={{
          columns: { initial: { hidden: new Set(["b"]), pinned: { left: [], right: ["a"] } } },
        }}
        aria-label="People"
      />,
    );

    expect(headerLabels()).toEqual(["C", "A"]);
    expect(screen.getAllByRole("gridcell")[1]?.getAttribute("data-pinned")).toBe("right");
  });

  it("renders multi-level headers and offsets row indexes", () => {
    render(
      <DataGrid
        rows={people}
        columns={columns}
        getRowId={(row) => row.id}
        features={{
          selection: "range",
          columns: { groups: [{ id: "AB", children: ["a", "b"] }] },
        }}
        aria-label="People"
      />,
    );

    const group = screen.getByText("AB");

    expect(group.getAttribute("aria-colspan")).toBe("2");
    expect(screen.getAllByRole("row")[2]?.getAttribute("aria-rowindex")).toBe("3");

    fireEvent.click(group);
    const edges = screen.getAllByRole("gridcell").map((c) => c.getAttribute("data-range-edge"));

    expect(edges.slice(0, 3)[2]).toBeNull();
    expect(edges[0]).not.toBeNull();
    expect(edges[1]).not.toBeNull();
  });

  it("reorders with Ctrl+Shift+Arrow on a header", () => {
    render(
      <DataGrid
        rows={people}
        columns={columns}
        getRowId={(row) => row.id}
        features={{ columns: true }}
        aria-label="People"
      />,
    );

    fireEvent.keyDown(screen.getByText("A"), { key: "ArrowRight", ctrlKey: true, shiftKey: true });
    expect(headerLabels()).toEqual(["B", "A", "C"]);
  });
});

describe("column layout hooks", () => {
  it("toggles visibility through the hook", () => {
    const grid = createDataGrid({
      rows: people,
      columns: columns as never,
      getRowId: (row: Person) => row.id,
      modules: [columnLayout()],
    });

    function Panel() {
      const layout = useDataGridColumnLayout(grid);
      const { columns: items } = useDataGridColumnVisibility(grid);

      return (
        <div>
          <output data-testid="ids">{layout.displayedColumnIds.join(",")}</output>
          {items.map((item) => (
            <button
              type="button"
              key={String(item.id)}
              onClick={() => layout.toggleColumn(item.id)}
            >
              {String(item.id)}
            </button>
          ))}
        </div>
      );
    }

    render(<Panel />);
    expect(screen.getByTestId("ids").textContent).toBe("a,b,c");
    fireEvent.click(within(document.body).getByText("b"));
    expect(screen.getByTestId("ids").textContent).toBe("a,c");
    act(() => {
      grid.getModule<{ showAllColumns(): unknown }>("columns")?.api.showAllColumns();
    });
    expect(screen.getByTestId("ids").textContent).toBe("a,b,c");
    grid.dispose();
  });
});

describe("column drag and pinned offsets", () => {
  function setup() {
    return createDataGrid({
      rows: people,
      columns: columns as never,
      getRowId: (row: Person) => row.id,
      modules: [columnLayout({ initial: { pinned: { left: ["c"], right: [] } } })],
    });
  }

  it("removes window listeners on cancel and never moves", () => {
    const grid = setup();
    const remove = vi.spyOn(window, "removeEventListener");
    const props = getDataGridColumnDragProps(grid, "a");

    props.onPointerDown({
      button: 0,
      isPrimary: true,
      clientX: 0,
      clientY: 0,
    } as never);
    window.dispatchEvent(new Event("pointercancel"));

    const removed = remove.mock.calls.map((call) => call[0]);

    expect(removed).toEqual(
      expect.arrayContaining(["pointermove", "pointerup", "pointercancel", "blur"]),
    );
    expect(
      grid.getModule<{ getDisplayedColumnIds(): string[] }>("columns")?.api.getDisplayedColumnIds(),
    ).toEqual(["c", "a", "b"]);
    remove.mockRestore();
    grid.dispose();
  });

  it("reports pinned sticky offsets", () => {
    const grid = setup();
    let offsets: ReturnType<typeof useDataGridPinnedOffsets> | undefined;

    function Probe() {
      offsets = useDataGridPinnedOffsets(grid);
      return null;
    }

    render(<Probe />);
    expect(offsets?.getStyle("c")).toMatchObject({ position: "sticky", left: 0 });
    expect(offsets?.getStyle("a")).toBeUndefined();
    grid.dispose();
  });
});

describe("column drag state, header rows and container width", () => {
  it("drags a header over another, publishes the drop target and moves on pointer up", () => {
    const grid = createDataGrid({
      rows: people,
      columns: columns as never,
      getRowId: (row: Person) => row.id,
      modules: [columnLayout({ groups: [{ id: "AB", children: ["a", "b"] }] })],
    });
    const seen: unknown[] = [];
    const statuses: string[] = [];
    let rows = 0;

    function Probe() {
      seen.push(useDataGridColumnDragState(grid));
      rows = useDataGridHeaderRows(grid).length;

      return (
        <>
          <span data-column-drag-id="a" />
          <span data-column-drag-id="c" />
        </>
      );
    }

    render(<Probe />);
    expect(rows).toBe(2);

    const props = getDataGridColumnDragProps(grid, "a", {
      onMove: (status) => statuses.push(status),
    });
    getDataGridColumnDragProps(grid, "c");
    const target = document.querySelector('[data-column-drag-id="c"]') as HTMLElement;

    props.onPointerDown({ button: 0, isPrimary: true, clientX: 0, clientY: 0 } as never);
    Object.defineProperty(document, "elementFromPoint", {
      value: () => target,
      configurable: true,
    });
    act(() => {
      window.dispatchEvent(new MouseEvent("pointermove", { clientX: 40, clientY: 0 }));
    });
    expect(seen.at(-1)).toMatchObject({ columnId: "a", overColumnId: "c" });

    const swallowed = vi.fn();

    props.onClickCapture({ stopPropagation: swallowed, preventDefault: swallowed });
    expect(swallowed).toHaveBeenCalledTimes(2);

    act(() => {
      window.dispatchEvent(new MouseEvent("pointerup"));
    });
    expect(seen.at(-1)).toBeNull();
    expect(statuses).toEqual(["updated"]);
    grid.dispose();
  });

  it("feeds the container width to the grid", () => {
    const grid = createDataGrid({
      rows: people,
      columns: [{ id: "a", header: "A", accessorKey: "a", flex: 1 }] as never,
      getRowId: (row: Person) => row.id,
      modules: [columnLayout()],
    });
    const observe = vi.fn();
    const disconnect = vi.fn();

    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe = observe;
        disconnect = disconnect;
      },
    );

    const element = document.createElement("div");

    Object.defineProperty(element, "clientWidth", { value: 300 });

    function Probe() {
      useDataGridContainerWidth(grid, element);
      return null;
    }

    const view = render(<Probe />);

    expect(grid.getColumnWidth("a")).toBe(300);
    view.unmount();
    expect(disconnect).toHaveBeenCalled();
    vi.unstubAllGlobals();
    grid.dispose();
  });
});
