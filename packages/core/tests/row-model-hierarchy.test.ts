import { describe, expect, it, vi } from "vitest";
import { createCellAddress } from "../src/foundation/index.js";
import { createGridStore } from "../src/grid/index.js";
import type { GridColumn } from "../src/index.js";
import {
  FILTERING_MODULE_NAME,
  PAGINATION_MODULE_NAME,
  SORTING_MODULE_NAME,
  TREE_MODULE_NAME,
  createFilteringModule,
  createPaginationModule,
  createSortingModule,
  createTreeModule,
  flattenSubRows,
} from "../src/row-model/index.js";
import type { FilteringApi, PaginationApi, SortingApi, TreeApi } from "../src/row-model/index.js";

type Node = { id: number; name: string; parent: number | null; children?: Node[] };

const flat: Node[] = [
  { id: 1, name: "root-a", parent: null },
  { id: 2, name: "child-a1", parent: 1 },
  { id: 3, name: "child-a2", parent: 1 },
  { id: 4, name: "grand-a21", parent: 3 },
  { id: 5, name: "root-b", parent: null },
  { id: 6, name: "child-b1", parent: 5 },
];

const columns: readonly GridColumn<Node, string>[] = [{ id: "name", getValue: (r) => r.name }];

function makeTree(options = {}, extraModules: never[] = []) {
  const store = createGridStore<Node, number, string>({
    rows: flat.map((r) => ({ ...r })),
    columns,
    getRowId: (r) => r.id,
    modules: [
      createFilteringModule<Node, number, string>(),
      createSortingModule<Node, number, string>(),
      createTreeModule<Node, number, string>({ getParentId: (r) => r.parent, ...options }),
      ...extraModules,
    ],
  });

  return {
    store,
    tree: store.getModule(TREE_MODULE_NAME)?.api as TreeApi<number>,
    filters: store.getModule(FILTERING_MODULE_NAME)?.api as FilteringApi<string>,
    sorting: store.getModule(SORTING_MODULE_NAME)?.api as SortingApi<string>,
  };
}

const ids = (store: ReturnType<typeof makeTree>["store"]) => [...store.getNavigationOrder().rowIds];

describe("tree module", () => {
  it("shows only roots until nodes are expanded", () => {
    const { store, tree } = makeTree();

    expect(ids(store)).toEqual([1, 5]);
    tree.toggleExpanded(1);
    expect(ids(store)).toEqual([1, 2, 3, 5]);
    tree.setExpanded(3, true);
    expect(ids(store)).toEqual([1, 2, 3, 4, 5]);
    tree.collapseAll();
    expect(ids(store)).toEqual([1, 5]);
    tree.expandAll();
    expect(ids(store)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("reports depth, expandability and sibling counts for ARIA", () => {
    const { tree } = makeTree({ defaultExpanded: "all" });

    expect(tree.getRowInfo(4)).toEqual({
      depth: 2,
      parentId: 3,
      canExpand: false,
      expanded: false,
      setSize: 1,
      posInSet: 1,
    });
    expect(tree.getRowInfo(3)).toMatchObject({
      depth: 1,
      canExpand: true,
      expanded: true,
      setSize: 2,
      posInSet: 2,
    });
    expect(tree.getParentId(6)).toBe(5);
    expect(tree.getRowInfo(999)).toBeUndefined();
  });

  it("collapsing from expand-all keeps the other nodes open", () => {
    const { store, tree } = makeTree({ defaultExpanded: "all" });

    tree.setExpanded(1, false);
    expect(ids(store)).toEqual([1, 5, 6]);
    expect(tree.isExpanded(5)).toBe(true);
  });

  it("sorts siblings within each parent", () => {
    const { store, tree, sorting } = makeTree({ defaultExpanded: "all" });

    sorting.setSorting([{ columnId: "name", direction: "desc" }]);
    expect(ids(store)).toEqual([5, 6, 1, 3, 4, 2]);
    tree.collapseAll();
    expect(ids(store)).toEqual([5, 1]);
  });

  it("keeps ancestors of filter matches, or shows only matches in leaf-only mode", () => {
    const keep = makeTree({ defaultExpanded: "all" });

    keep.filters.setColumnFilter("name", "grand");
    expect(ids(keep.store)).toEqual([1, 3, 4]);

    const leaf = makeTree({ defaultExpanded: "all", filterMode: "leaf-only" });

    leaf.filters.setColumnFilter("name", "grand");
    expect(ids(leaf.store)).toEqual([4]);
  });

  it("tree rows are ordinary data rows: selection by ID survives collapse and clamps", () => {
    const { store, tree } = makeTree({ defaultExpanded: "all" });

    store.selectCell(createCellAddress(4, "name"));
    tree.setExpanded(3, false);
    expect(store.getState().activeCell?.rowId).not.toBe(4);
    expect(store.getState().activeCell).not.toBeNull();
    expect(store.getRowSourceIndex(4)).toBe(3);
  });

  it("notifies subscribers and survives cyclic parent pointers", () => {
    const listener = vi.fn();
    const store = createGridStore<Node, number, string>({
      rows: [
        { id: 1, name: "a", parent: 2 },
        { id: 2, name: "b", parent: 1 },
        { id: 3, name: "c", parent: null },
      ],
      columns,
      getRowId: (r) => r.id,
      modules: [
        createTreeModule<Node, number, string>({
          getParentId: (r) => r.parent,
          defaultExpanded: "all",
        }),
      ],
    });

    const handle = store.getModule(TREE_MODULE_NAME);

    if (!handle) {
      throw new Error("tree module missing");
    }

    handle.subscribe(listener);
    (handle.api as TreeApi<number>).toggleExpanded(3);
    expect(listener).toHaveBeenCalled();
    // The cycle has no root, so only the real root is displayed; nothing hangs.
    expect(ids(store as never)).toEqual([3]);
  });

  it("flattens nested rows with parent pointers", () => {
    const nested: Node[] = [
      {
        id: 1,
        name: "a",
        parent: null,
        children: [{ id: 2, name: "b", parent: 1, children: [{ id: 3, name: "c", parent: 2 }] }],
      },
      { id: 4, name: "d", parent: null },
    ];
    const { rows, parentIds } = flattenSubRows(
      nested,
      (r) => r.children,
      (r) => r.id,
    );

    expect(rows.map((r) => r.id)).toEqual([1, 2, 3, 4]);
    expect(parentIds.get(3)).toBe(2);
    expect(parentIds.get(4)).toBeNull();
  });
});

describe("pagination module", () => {
  const rows: Node[] = Array.from({ length: 23 }, (_, i) => ({
    id: i + 1,
    name: `n${i + 1}`,
    parent: null,
  }));

  function make(options = {}) {
    const store = createGridStore<Node, number, string>({
      rows,
      columns,
      getRowId: (r) => r.id,
      modules: [
        createFilteringModule<Node, number, string>(),
        createPaginationModule<Node, number, string>({ initial: { pageSize: 10 }, ...options }),
      ],
    });

    return {
      store,
      page: store.getModule(PAGINATION_MODULE_NAME)?.api as PaginationApi,
      filters: store.getModule(FILTERING_MODULE_NAME)?.api as FilteringApi<string>,
    };
  }

  it("slices the displayed rows and navigates pages", () => {
    const { store, page } = make();

    expect(store.getNavigationOrder().rowIds).toHaveLength(10);
    expect(page.getPageCount()).toBe(3);
    page.nextPage();
    expect(store.getNavigationOrder().rowIds[0]).toBe(11);
    page.setPageIndex(2);
    expect(store.getNavigationOrder().rowIds).toHaveLength(3);
    page.nextPage();
    expect(page.getPaginationState()).toMatchObject({
      pageIndex: 2,
      canNextPage: false,
      canPreviousPage: true,
    });
    page.setPageIndex(0);
    page.previousPage();
    expect(page.getPaginationState().pageIndex).toBe(0);
    expect(store.getSourceRowCount()).toBe(23);
  });

  it("keeps the first visible row on screen when the page size changes", () => {
    const { store, page } = make();

    page.setPageIndex(1);
    page.setPageSize(5);
    expect(page.getPaginationState()).toMatchObject({ pageIndex: 2, pageSize: 5 });
    expect(store.getNavigationOrder().rowIds[0]).toBe(11);
  });

  it("clamps the page when filtering shrinks the row count", () => {
    const { store, page, filters } = make();

    page.setPageIndex(2);
    filters.setColumnFilter("name", "n1");
    // n1, n10..n19 -> 11 rows -> two pages; page 2 clamps to 1.
    expect(page.getPaginationState().pageIndex).toBe(1);
    expect(page.getPaginationState().rowCount).toBe(11);
    expect(store.getNavigationOrder().rowIds.length).toBe(1);
  });

  it("collapses a range whose endpoints leave the page and keeps the active cell", () => {
    const { store, page } = make();

    store.selectCell(createCellAddress(1, "name"));
    store.setRange(createCellAddress(1, "name"), createCellAddress(5, "name"));
    page.nextPage();
    expect(store.getState().range).toBeNull();
    expect(store.getState().activeCell).not.toBeNull();
  });

  it("manual mode stores the model and derives the page count from rowCount", () => {
    const { store, page } = make({ manual: true, rowCount: 95 });

    expect(page.getPageCount()).toBe(10);
    page.setPageIndex(3);
    expect(store.getNavigationOrder().rowIds).toHaveLength(23);
    page.setRowCount(15);
    expect(page.getPaginationState()).toMatchObject({ pageCount: 2, pageIndex: 1 });
  });

  it("paginates a tree after flattening", () => {
    const store = createGridStore<Node, number, string>({
      rows: flat.map((r) => ({ ...r })),
      columns,
      getRowId: (r) => r.id,
      modules: [
        createTreeModule<Node, number, string>({
          getParentId: (r) => r.parent,
          defaultExpanded: "all",
        }),
        createPaginationModule<Node, number, string>({ initial: { pageSize: 4 } }),
      ],
    });
    const page = store.getModule(PAGINATION_MODULE_NAME)?.api as PaginationApi;

    expect([...store.getNavigationOrder().rowIds]).toEqual([1, 2, 3, 4]);
    page.nextPage();
    expect([...store.getNavigationOrder().rowIds]).toEqual([5, 6]);
  });
});

describe("data edits with hierarchy stages installed", () => {
  it("re-evaluates the tree stage and leaves pagination alone on a data change", async () => {
    const store = createGridStore<Node, number, string>({
      rows: flat.map((r) => ({ ...r })),
      columns,
      getRowId: (r) => r.id,
      commitEdit: (context) => {
        (context.row as Record<string, unknown>)[context.column.id] = context.value;
      },
      modules: [
        createTreeModule<Node, number, string>({
          getParentId: (r) => r.parent,
          defaultExpanded: "all",
        }),
        createPaginationModule<Node, number, string>({ initial: { pageSize: 10 } }),
      ],
    });
    const treeApi = store.getModule(TREE_MODULE_NAME)?.api as TreeApi<number>;
    const started = store.beginEdit(createCellAddress(2, "name"));

    if (started.status !== "started") {
      throw new Error("edit");
    }

    store.updateDraft(started.session.id, "renamed");
    await store.commitEdit(started.session.id);

    expect(treeApi.getTreeState().filterMode).toBe("keep-ancestors");
    expect([...store.getNavigationOrder().rowIds]).toEqual([1, 2, 3, 4, 5, 6]);
  });
});
