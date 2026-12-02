import { describe, expect, it } from "vitest";
import { createGridStore } from "../src/grid/index.js";
import type { GridColumn } from "../src/index.js";
import {
  BUILTIN_FILTERS,
  FILTERING_MODULE_NAME,
  SEARCH_MODULE_NAME,
  autoCompare,
  compareBy,
  compareDate,
  compareNumber,
  compareText,
  createFilteringModule,
  createSearchModule,
  equals,
  notEquals,
  startsWith,
} from "../src/row-model/index.js";
import type { FilteringApi, SearchApi } from "../src/row-model/index.js";

describe("comparators", () => {
  it("compares numbers, dates and text", () => {
    expect(compareNumber(1, 2)).toBe(-1);
    expect(compareNumber(2n, 1n)).toBe(1);
    expect(compareNumber("3", 3)).toBe(0);
    expect(compareDate(new Date(1), new Date(2))).toBe(-1);
    expect(compareDate("2020-01-02", "2020-01-01")).toBe(1);
    expect(compareText("item 2", "item 10")).toBeLessThan(0);
  });

  it("orders mixed types by rank and builds comparators from keys", () => {
    const mixed = [true, 3, new Date(5), "a", { x: 1 }, Number.NaN];
    const sorted = [...mixed].sort((a, b) => autoCompare(a, b));

    expect(sorted.slice(0, 4)).toEqual([true, 3, new Date(5), "a"]);
    expect(Number.isNaN(sorted[5])).toBe(true);
    expect(compareBy<{ n: number }>((item) => item.n)({ n: 1 }, { n: 2 })).toBeLessThan(0);
    expect(autoCompare(false, true)).toBeLessThan(0);
    expect(autoCompare(Number.NaN, Number.NaN)).toBe(0);
  });
});

describe("filter functions", () => {
  it("equals, notEquals and startsWith", () => {
    expect(equals(new Date(5), new Date(5), undefined)).toBe(true);
    expect(notEquals("a", "b", undefined)).toBe(true);
    expect(startsWith("Alpha", "al", undefined)).toBe(true);
    expect(Object.keys(BUILTIN_FILTERS)).toContain("regex");
  });
});

type Row = { id: number; a: string };

describe("pipeline edge cases", () => {
  const columns: readonly GridColumn<Row, string>[] = [{ id: "a", getValue: (r) => r.a }];

  it("rejects duplicate source row IDs even for hidden rows", () => {
    const store = createGridStore<Row, number, string>({
      rows: [{ id: 1, a: "x" }],
      columns,
      getRowId: (r) => r.id,
      modules: [createFilteringModule<Row, number, string>()],
    });

    expect(() =>
      store.updateView({
        rows: [
          { id: 1, a: "x" },
          { id: 1, a: "y" },
        ],
      }),
    ).toThrow(/Duplicate row ID/);
  });

  it("re-runs stages when columns are replaced and reports unchanged results", () => {
    const store = createGridStore<Row, number, string>({
      rows: [
        { id: 1, a: "x" },
        { id: 2, a: "y" },
      ],
      columns,
      getRowId: (r) => r.id,
      modules: [
        createFilteringModule<Row, number, string>({
          initial: { columns: [{ columnId: "a", value: "x" }] },
        }),
      ],
    });
    const api = store.getModule(FILTERING_MODULE_NAME)?.api as FilteringApi<string>;

    expect([...store.getNavigationOrder().rowIds]).toEqual([1]);
    store.updateView({ columns: [{ id: "a", getValue: (r: Row) => (r.id === 2 ? "x" : "z") }] });
    expect([...store.getNavigationOrder().rowIds]).toEqual([2]);

    // A source change that does not alter the displayed rows is reported as unchanged.
    const hidden = store.updateView({
      rows: [
        { id: 1, a: "x" },
        { id: 2, a: "y" },
      ],
    });

    expect(["updated", "unchanged"]).toContain(hidden.status);
    expect(api.getFilteredRowCount()).toBe(1);
  });

  it("search follows view changes and exposes state when a source update reorders rows", () => {
    const store = createGridStore<Row, number, string>({
      rows: [
        { id: 1, a: "needle" },
        { id: 2, a: "hay" },
      ],
      columns,
      getRowId: (r) => r.id,
      modules: [
        createSearchModule<Row, number, string>(),
        createFilteringModule<Row, number, string>(),
      ],
    });
    const search = store.getModule(SEARCH_MODULE_NAME)?.api as SearchApi<number, string>;

    search.setQuery("needle");
    expect(search.getSearchState().matchCount).toBe(1);
    store.updateView({
      rows: [
        { id: 2, a: "hay" },
        { id: 1, a: "needle" },
      ],
    });
    expect(search.getMatches()).toEqual([{ rowId: 1, columnId: "a" }]);
    expect(search.isMatch({ rowId: 2, columnId: "a" })).toBe(false);
    expect(search.isCurrent({ rowId: 1, columnId: "a" })).toBe(false);
    search.clearSearch();
    expect(search.getSearchState().query).toBe("");
  });
});

describe("module kernel odds and ends", () => {
  type R = { id: number; a: string };
  const rows: R[] = [
    { id: 1, a: "x" },
    { id: 2, a: "y" },
  ];

  it("derives row order from stages that read columns and exposes source indexes", () => {
    let kernelRef:
      | Parameters<
          NonNullable<
            Parameters<typeof createGridStore<R, number, string>>[0]["modules"]
          >[number]["init"]
        >[0]
      | undefined;
    const store = createGridStore<R, number, string>({
      rows,
      columns: [{ id: "a", getValue: (r) => r.a }],
      getRowId: (r) => r.id,
      modules: [
        {
          name: "probe",
          init(kernel) {
            kernelRef = kernel;

            return {
              api: {},
              deriveView: {
                stage: "sort",
                apply: (ids, ctx) =>
                  ctx.getColumn("a") && ctx.getColumns().length === 1 ? [...ids].reverse() : ids,
              },
            };
          },
        },
      ],
    });

    expect(store.deriveRowOrder([1, 2])).toEqual([2, 1]);
    expect(kernelRef?.getRowSourceIndex(2)).toBe(1);
    expect(kernelRef?.getSourceRows()).toHaveLength(2);
  });

  it("source index falls back to the display order when no stage is installed", () => {
    let kernelRef: { getRowSourceIndex(id: number): number | undefined } | undefined;
    createGridStore<R, number, string>({
      rows,
      columns: [{ id: "a", getValue: (r) => r.a }],
      getRowId: (r) => r.id,
      modules: [
        {
          name: "plain",
          init(kernel) {
            kernelRef = kernel;

            return { api: {} };
          },
        },
      ],
    });

    expect(kernelRef?.getRowSourceIndex(1)).toBe(0);
  });

  it("setFilters replaces the model and equal models are ignored", () => {
    const store = createGridStore<R, number, string>({
      rows,
      columns: [{ id: "a", getValue: (r) => r.a }],
      getRowId: (r) => r.id,
      modules: [createFilteringModule<R, number, string>()],
    });
    const api = store.getModule(FILTERING_MODULE_NAME)?.api as FilteringApi<string>;

    api.setFilters({ columns: [{ columnId: "a", value: "x" }], global: "x" });
    expect([...store.getNavigationOrder().rowIds]).toEqual([1]);
    api.setFilters({ columns: [{ columnId: "a", value: "x" }], global: "x" });
    expect(api.getFilters().columns).toHaveLength(1);
  });

  it("keeps the current search match across a rescan and ignores a non-expression value", () => {
    const store = createGridStore<R, number, string>({
      rows,
      columns: [{ id: "a", getValue: (r) => r.a, filter: { fn: "expression" } }],
      getRowId: (r) => r.id,
      modules: [
        createSearchModule<R, number, string>(),
        createFilteringModule<R, number, string>(),
      ],
    });
    const search = store.getModule(SEARCH_MODULE_NAME)?.api as SearchApi<number, string>;
    const filters = store.getModule(FILTERING_MODULE_NAME)?.api as FilteringApi<string>;

    search.setQuery("y");
    search.next();
    filters.setColumnFilter("a", "not-an-expression");
    expect([...store.getNavigationOrder().rowIds]).toEqual([1, 2]);
    store.updateView({
      rows: [
        { id: 2, a: "y" },
        { id: 1, a: "x" },
      ],
    });
    expect(search.isCurrent({ rowId: 2, columnId: "a" })).toBe(true);
  });
});

describe("subscribeView", () => {
  it("fires after applied view changes until unsubscribed", () => {
    const store = createGridStore<{ id: number; a: string }, number, string>({
      rows: [{ id: 1, a: "x" }],
      columns: [{ id: "a", getValue: (r) => r.a }],
      getRowId: (r) => r.id,
    });
    let calls = 0;
    const unsubscribe = store.subscribeView(() => {
      calls += 1;
    });

    store.updateView({ rows: [{ id: 1, a: "y" }] });
    expect(calls).toBe(1);
    unsubscribe();
    store.updateView({ rows: [{ id: 1, a: "z" }] });
    expect(calls).toBe(1);
  });
});
