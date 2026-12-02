import { describe, expect, it, vi } from "vitest";
import { createCellAddress } from "../src/foundation/index.js";
import { createGridStore } from "../src/grid/index.js";
import type { GridColumn } from "../src/index.js";
import {
  FILTERING_MODULE_NAME,
  SEARCH_MODULE_NAME,
  createFilteringModule,
  createSearchModule,
} from "../src/row-model/index.js";
import type { FilteringApi, SearchApi } from "../src/row-model/index.js";

type Row = { id: number; a: string; b: string };

const rows: Row[] = [
  { id: 1, a: "Apple pie", b: "x" },
  { id: 2, a: "banana", b: "apple tart" },
  { id: 3, a: "Cherry", b: "Éclair" },
  { id: 4, a: "date", b: "APPLE" },
];
const columns: readonly GridColumn<Row, string>[] = [
  { id: "a", getValue: (r) => r.a },
  { id: "b", getValue: (r) => r.b },
];

function make() {
  const store = createGridStore<Row, number, string>({
    rows,
    columns,
    getRowId: (r) => r.id,
    modules: [
      createSearchModule<Row, number, string>(),
      createFilteringModule<Row, number, string>(),
    ],
  });

  return {
    store,
    search: store.getModule(SEARCH_MODULE_NAME)?.api as SearchApi<number, string>,
    filters: store.getModule(FILTERING_MODULE_NAME)?.api as FilteringApi<string>,
  };
}

describe("search module", () => {
  it("finds matches in navigation order, case and diacritic insensitive by default", () => {
    const { search } = make();

    search.setQuery("apple");
    expect(search.getMatches()).toEqual([
      createCellAddress(1, "a"),
      createCellAddress(2, "b"),
      createCellAddress(4, "b"),
    ]);
    search.setQuery("eclair");
    expect(search.getMatches()).toEqual([createCellAddress(3, "b")]);
    search.setQuery("");
    expect(search.getSearchState().matchCount).toBe(0);
  });

  it("supports matchCase, wholeCell, column restriction and maxMatches", () => {
    const { search } = make();

    search.setQuery("apple", { matchCase: true });
    expect(search.getMatches()).toEqual([createCellAddress(2, "b")]);
    search.setQuery("banana", { wholeCell: true });
    expect(search.getMatches()).toHaveLength(1);
    search.setQuery("apple", { columns: ["a"] });
    expect(search.getMatches()).toEqual([createCellAddress(1, "a")]);
    search.setQuery("a", { maxMatches: 2 });
    expect(search.getSearchState()).toMatchObject({ matchCount: 2, truncated: true });
  });

  it("moves the active cell with next/previous and wraps", () => {
    const { store, search } = make();

    search.setQuery("apple");
    expect(search.next()).toEqual(createCellAddress(1, "a"));
    expect(store.getState().activeCell).toEqual(createCellAddress(1, "a"));
    expect(search.next()).toEqual(createCellAddress(2, "b"));
    expect(search.isCurrent(createCellAddress(2, "b"))).toBe(true);
    expect(search.previous()).toEqual(createCellAddress(1, "a"));
    expect(search.previous()).toEqual(createCellAddress(4, "b"));
    expect(search.getSearchState().currentIndex).toBe(2);

    search.setQuery("nothing");
    expect(search.next()).toBeNull();
  });

  it("notifies only cells whose match or current flag flipped", () => {
    const { search, store } = make();
    const hit = vi.fn();
    const miss = vi.fn();

    store.subscribeCell(createCellAddress(1, "a"), hit);
    store.subscribeCell(createCellAddress(3, "a"), miss);

    search.setQuery("apple");
    expect(hit).toHaveBeenCalled();
    expect(miss).not.toHaveBeenCalled();

    hit.mockClear();
    search.next();
    search.next();
    expect(hit.mock.calls.length).toBeGreaterThan(0);
    expect(miss).not.toHaveBeenCalled();
  });

  it("follows the displayed rows when filters hide matches", () => {
    const { search, filters } = make();

    search.setQuery("apple");
    expect(search.getMatches()).toHaveLength(3);
    filters.setColumnFilter("a", "banana");
    expect(search.getMatches()).toEqual([createCellAddress(2, "b")]);
    expect(search.getSearchState().matchCount).toBe(1);
  });
});
