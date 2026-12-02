import { describe, expect, it, vi } from "vitest";
import { createCellAddress } from "../src/foundation/index.js";
import { createGridStore } from "../src/grid/index.js";
import type { GridColumn } from "../src/index.js";
import {
  FILTERING_MODULE_NAME,
  SORTING_MODULE_NAME,
  between,
  createFilteringModule,
  createSortingModule,
  includesText,
  inSet,
  isEmpty,
  regex,
} from "../src/row-model/index.js";
import type { FilteringApi, SortingApi } from "../src/row-model/index.js";

type Row = { id: number; name: string; age: number | null; team: string };

const rows: Row[] = [
  { id: 1, name: "Zoë", age: 30, team: "blue" },
  { id: 2, name: "zoe", age: 25, team: "red" },
  { id: 3, name: "Adam", age: null, team: "blue" },
  { id: 4, name: "Bea", age: 41, team: "red" },
];

const columns: readonly GridColumn<Row, string>[] = [
  { id: "name", getValue: (r) => r.name },
  { id: "age", getValue: (r) => r.age, filter: { fn: "between" } },
  { id: "team", getValue: (r) => r.team, filter: { fn: "equals", global: false } },
];

function make(options = {}, withSort = false) {
  const store = createGridStore<Row, number, string>({
    rows: rows.map((r) => ({ ...r })),
    columns,
    getRowId: (r) => r.id,
    modules: [
      createFilteringModule<Row, number, string>(options),
      ...(withSort ? [createSortingModule<Row, number, string>()] : []),
    ],
    commitEdit: (context) => {
      (context.row as Record<string, unknown>)[context.column.id] = context.value;
    },
  });

  return {
    store,
    filters: store.getModule(FILTERING_MODULE_NAME)?.api as FilteringApi<string>,
    sorting: store.getModule(SORTING_MODULE_NAME)?.api as SortingApi<string> | undefined,
  };
}

const ids = (store: ReturnType<typeof make>["store"]) => [...store.getNavigationOrder().rowIds];

describe("built-in filter functions", () => {
  it("includesText ignores case and diacritics", () => {
    expect(includesText("Zoë", "zoe")).toBe(true);
    expect(includesText("Adam", "dam")).toBe(true);
    expect(includesText("Adam", "xyz")).toBe(false);
    expect(includesText("anything", "")).toBe(true);
  });

  it("between handles open ends, null cells and dates", () => {
    expect(between(5, [1, 10], undefined)).toBe(true);
    expect(between(5, [6, null], undefined)).toBe(false);
    expect(between(null, [1, 2], undefined)).toBe(false);
    expect(between(new Date(5), [new Date(1), new Date(9)], undefined)).toBe(true);
  });

  it("inSet, isEmpty and regex are defensive", () => {
    expect(inSet("a", new Set(["a"]), undefined)).toBe(true);
    expect(inSet("b", ["a"], undefined)).toBe(false);
    expect(isEmpty("", undefined, undefined)).toBe(true);
    expect(regex("abc", "^a.c$", undefined)).toBe(true);
    expect(regex("abc", "(", undefined)).toBe(false);
    expect(regex("abc", "a".repeat(101), undefined)).toBe(false);
  });
});

describe("filtering module", () => {
  it("combines column filters with AND and never mutates rows", () => {
    const { store, filters } = make();

    filters.setColumnFilter("team", "blue");
    expect(ids(store)).toEqual([1, 3]);
    filters.setColumnFilter("name", "adam");
    expect(ids(store)).toEqual([3]);
    expect(filters.getFilteredRowCount()).toBe(1);
    expect(filters.getSourceRowCount()).toBe(4);
    expect(store.getSourceRowCount()).toBe(4);

    filters.setColumnFilter("team", undefined);
    filters.setColumnFilter("name", undefined);
    expect(ids(store)).toEqual([1, 2, 3, 4]);
  });

  it("applies the quick filter across opted-in columns and ANDs with column filters", () => {
    const { store, filters } = make();

    filters.setGlobalFilter("zoe");
    expect(ids(store)).toEqual([1, 2]);
    // "team" opted out of the quick filter: "red" matches nothing.
    filters.setGlobalFilter("red");
    expect(ids(store)).toEqual([]);
    filters.setGlobalFilter("zoe");
    filters.setColumnFilter("age", [26, 40]);
    expect(ids(store)).toEqual([1]);
    filters.clearFilters();
    expect(ids(store)).toEqual([1, 2, 3, 4]);
  });

  it("evaluates expression trees", () => {
    const columnsWithExpression: GridColumn<Row, string>[] = [
      { id: "name", getValue: (r) => r.name, filter: { fn: "expression" } },
      columns[1] as GridColumn<Row, string>,
      columns[2] as GridColumn<Row, string>,
    ];
    const store = createGridStore<Row, number, string>({
      rows,
      columns: columnsWithExpression,
      getRowId: (r) => r.id,
      modules: [createFilteringModule<Row, number, string>()],
    });
    const api = store.getModule(FILTERING_MODULE_NAME)?.api as FilteringApi<string>;

    api.setColumnFilter("name", {
      op: "and",
      args: [
        { op: "not", arg: { columnId: "team", fn: "equals", value: "red" } },
        {
          op: "or",
          args: [
            { columnId: "name", value: "zo" },
            { columnId: "name", value: "adam" },
          ],
        },
      ],
    });
    expect([...store.getNavigationOrder().rowIds]).toEqual([1, 3]);
  });

  it("computes facets over rows passing every other filter", () => {
    const { filters } = make();

    filters.setColumnFilter("team", "blue");
    expect(filters.getColumnFacets("team").map((f) => [f.value, f.count])).toEqual([
      ["blue", 2],
      ["red", 2],
    ]);
    expect(filters.getColumnFacets("name", { limit: 2 })).toHaveLength(2);
    expect(filters.getColumnFacets("name").map((f) => f.value)).toEqual(["Adam", "Zoë"]);
    expect(filters.getColumnFacets("missing")).toEqual([]);
  });

  it("clamps selection when the active row is filtered out, or clears it on request", () => {
    const clamp = make();

    clamp.store.selectCell(createCellAddress(3, "name"));
    clamp.filters.setColumnFilter("team", "red");
    expect(clamp.store.getState().activeCell?.rowId).not.toBe(3);
    expect(clamp.store.getState().activeCell).not.toBeNull();

    const store = createGridStore<Row, number, string>({
      rows,
      columns,
      getRowId: (r) => r.id,
      rowModel: { selectionOnHide: "clear" },
      modules: [createFilteringModule<Row, number, string>()],
    });
    const api = store.getModule(FILTERING_MODULE_NAME)?.api as FilteringApi<string>;

    store.selectCell(createCellAddress(3, "name"));
    api.setColumnFilter("team", "red");
    expect(store.getState().activeCell).toBeNull();
  });

  it("filters before sorting and keeps source indexes", () => {
    const { store, filters, sorting } = make({}, true);

    sorting?.setSorting([{ columnId: "name", direction: "desc" }]);
    filters.setColumnFilter("team", "red");
    expect(ids(store)).toEqual([2, 4]);
    expect(store.getRowSourceIndex(4)).toBe(3);
    expect(store.getRowSourceIndex(3)).toBe(2);
  });

  it("keeps the edited row visible until the edit ends, then re-filters", async () => {
    const { store, filters } = make({
      initial: { columns: [{ columnId: "team", value: "blue" }] },
    });

    expect(ids(store)).toEqual([1, 3]);

    const started = store.beginEdit(createCellAddress(1, "team"));

    if (started.status !== "started") {
      throw new Error("edit");
    }

    store.updateDraft(started.session.id, "red");
    filters.setColumnFilter("name", "z");
    expect(ids(store)).toContain(1);
    await store.commitEdit(started.session.id);
    expect(ids(store)).not.toContain(3);
    expect(ids(store)).toEqual([]);
  });

  it("manual mode stores the model and leaves rows alone", () => {
    const { store, filters } = make({ manual: true });
    const listener = vi.fn();

    store.getModule(FILTERING_MODULE_NAME)?.subscribe(listener);
    filters.setColumnFilter("team", "blue");

    expect(ids(store)).toEqual([1, 2, 3, 4]);
    expect(filters.getFilters().columns).toHaveLength(1);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("skips re-filtering when an unrelated column is edited", async () => {
    const fn = vi.fn((cell: unknown, filter: unknown) => cell === filter);
    const store = createGridStore<Row, number, string>({
      rows: rows.map((r) => ({ ...r })),
      columns: [
        { id: "name", getValue: (r) => r.name },
        { id: "team", getValue: (r) => r.team, filter: { fn } },
      ],
      getRowId: (r) => r.id,
      modules: [
        createFilteringModule<Row, number, string>({
          initial: { columns: [{ columnId: "team", value: "blue" }] },
        }),
      ],
      commitEdit: (context) => {
        (context.row as Record<string, unknown>)[context.column.id] = context.value;
      },
    });

    fn.mockClear();
    const started = store.beginEdit(createCellAddress(1, "name"));

    if (started.status !== "started") {
      throw new Error("edit");
    }

    store.updateDraft(started.session.id, "Zed");
    await store.commitEdit(started.session.id);
    expect(fn).not.toHaveBeenCalled();
  });
});
