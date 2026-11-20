// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  DataGrid,
  createDataGrid,
  flattenSubRows,
  getDataGridTreeRowProps,
  pagination,
  tree,
  useDataGridPagination,
  useDataGridTree,
} from "../../src/index.js";
import type { DataGridColumns } from "../../src/index.js";

afterEach(cleanup);

type Node = { id: number; name: string; parent: number | null };

const nodes: Node[] = [
  { id: 1, name: "root-a", parent: null },
  { id: 2, name: "child-a1", parent: 1 },
  { id: 3, name: "child-a2", parent: 1 },
  { id: 4, name: "root-b", parent: null },
];

const columns = [
  { id: "name", header: "Name", accessorKey: "name" },
] satisfies DataGridColumns<Node>;

function names(): string[] {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("gridcell")[0]?.textContent ?? "");
}

describe("Prebuilt tree", () => {
  it("renders a treegrid with ARIA levels, expand/collapse buttons and keyboard support", () => {
    render(
      <DataGrid
        rows={nodes}
        columns={columns}
        getRowId={(row) => row.id}
        features={{ tree: { getParentId: (row: Node) => row.parent } }}
        aria-label="Tree"
      />,
    );

    expect(screen.getByRole("treegrid")).toBeTruthy();
    expect(names()).toEqual(["root-a", "root-b"]);

    const rootA = screen.getAllByRole("row")[1] as HTMLElement;

    expect(rootA.getAttribute("aria-level")).toBe("1");
    expect(rootA.getAttribute("aria-expanded")).toBe("false");
    expect(rootA.getAttribute("aria-setsize")).toBe("2");
    expect(rootA.getAttribute("aria-posinset")).toBe("1");

    fireEvent.click(within(rootA).getByRole("button", { name: "Expand row" }));
    expect(names()).toEqual(["root-a", "child-a1", "child-a2", "root-b"]);

    const child = screen.getAllByRole("row")[2] as HTMLElement;

    expect(child.getAttribute("aria-level")).toBe("2");
    expect(child.hasAttribute("aria-expanded")).toBe(false);

    // Keyboard: ArrowLeft on a child moves to its parent; on an expanded parent it collapses.
    const cell = within(child).getAllByRole("gridcell")[0] as HTMLElement;

    fireEvent.click(cell);
    fireEvent.keyDown(cell, { key: "ArrowLeft" });
    const parentCell = within(screen.getAllByRole("row")[1] as HTMLElement).getAllByRole(
      "gridcell",
    )[0] as HTMLElement;

    fireEvent.keyDown(parentCell, { key: "ArrowLeft" });
    expect(names()).toEqual(["root-a", "root-b"]);
    fireEvent.keyDown(parentCell, { key: "ArrowRight" });
    expect(names()).toEqual(["root-a", "child-a1", "child-a2", "root-b"]);
  });

  it("supports defaultExpanded and custom toggle labels", () => {
    render(
      <DataGrid
        rows={nodes}
        columns={columns}
        getRowId={(row) => row.id}
        features={{
          tree: {
            getParentId: (row: Node) => row.parent,
            defaultExpanded: "all",
            toggleLabel: (expanded) => (expanded ? "Fold" : "Unfold"),
          },
        }}
        aria-label="Tree"
      />,
    );

    expect(names()).toHaveLength(4);
    expect(screen.getAllByRole("button", { name: "Fold" }).length).toBeGreaterThan(0);
  });
});

describe("Prebuilt pagination", () => {
  const many: Node[] = Array.from({ length: 12 }, (_, i) => ({
    id: i + 1,
    name: `n${i + 1}`,
    parent: null,
  }));

  it("renders a pager with app-owned labels and pages rows", () => {
    render(
      <DataGrid
        rows={many}
        columns={columns}
        getRowId={(row) => row.id}
        features={{
          pagination: {
            pageSize: 5,
            previousLabel: "Back",
            nextLabel: "Forward",
            statusLabel: (page, count) => `${page}/${count}`,
          },
        }}
        aria-label="Paged"
      />,
    );

    expect(names()).toEqual(["n1", "n2", "n3", "n4", "n5"]);
    expect(screen.getByText("1/3")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Back" }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Forward" }));
    expect(names()).toEqual(["n6", "n7", "n8", "n9", "n10"]);
    fireEvent.click(screen.getByRole("button", { name: "Forward" }));
    expect(names()).toEqual(["n11", "n12"]);
    expect((screen.getByRole("button", { name: "Forward" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it("can hide the pager and drive pages with hooks", () => {
    const grid = createDataGrid<Node, number, string>({
      rows: many,
      columns: [{ id: "name", getValue: (r) => r.name }],
      getRowId: (r) => r.id,
      modules: [pagination<Node, number, string>({ initial: { pageSize: 4 } })],
    });

    function View() {
      const page = useDataGridPagination(grid);

      return (
        <button type="button" onClick={page.nextPage}>
          {`${page.pageIndex + 1}/${page.pageCount}`}
        </button>
      );
    }

    render(<View />);
    expect(screen.getByRole("button").textContent).toBe("1/3");
    fireEvent.click(screen.getByRole("button"));
    expect(screen.getByRole("button").textContent).toBe("2/3");
    expect(grid.getView().rowIds).toEqual([5, 6, 7, 8]);
  });
});

describe("tree hooks", () => {
  it("exposes expand state, ARIA row props and flattenSubRows", () => {
    const grid = createDataGrid<Node, number, string>({
      rows: nodes,
      columns: [{ id: "name", getValue: (r) => r.name }],
      getRowId: (r) => r.id,
      modules: [tree<Node, number, string>({ getParentId: (r) => r.parent })],
    });

    function View() {
      const treeState = useDataGridTree<number>(grid);
      const props = getDataGridTreeRowProps(grid, 1);

      return (
        <button type="button" onClick={() => treeState.toggleExpanded(1)}>
          {String(props?.rowProps["aria-expanded"])}
        </button>
      );
    }

    render(<View />);
    expect(screen.getByRole("button").textContent).toBe("false");
    act(() => {
      grid.getModule<{ toggleExpanded(id: number): void }>("tree")?.api.toggleExpanded(1);
    });
    expect(screen.getByRole("button").textContent).toBe("true");
    expect(getDataGridTreeRowProps(grid, 999)).toBeUndefined();

    const flat = flattenSubRows(
      [{ id: 1, kids: [{ id: 2, kids: [] }] }],
      (r: { id: number; kids: { id: number; kids: never[] }[] }) => r.kids as never,
      (r) => r.id,
    );

    expect(flat.rows).toHaveLength(2);
    expect(flat.parentIds.get(2)).toBe(1);
  });
});
