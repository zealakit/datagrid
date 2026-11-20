import { describe, expect, it, vi } from "vitest";
import { createCellAddress } from "../src/foundation/index.js";
import { createGridStore } from "../src/grid/index.js";
import type { GridColumn } from "../src/index.js";
import { SORTING_MODULE_NAME, createSortingModule } from "../src/row-model/index.js";
import type { SortingApi } from "../src/row-model/index.js";

type Row = { id: number; name: string; age: number | null; team: string };

const base: Row[] = [
  { id: 1, name: "item 10", age: 30, team: "b" },
  { id: 2, name: "item 2", age: 25, team: "a" },
  { id: 3, name: "Item 3", age: null, team: "b" },
  { id: 4, name: "item 1", age: 25, team: "a" },
];

const columns: readonly GridColumn<Row, string>[] = [
  { id: "name", getValue: (r) => r.name },
  { id: "age", getValue: (r) => r.age },
  { id: "team", getValue: (r) => r.team },
];

function make(options = {}, rows: Row[] = base, cols = columns) {
  const store = createGridStore<Row, number, string>({
    rows,
    columns: cols,
    getRowId: (r) => r.id,
    modules: [createSortingModule<Row, number, string>(options)],
    commitEdit: (context) => {
      (context.row as Record<string, unknown>)[context.column.id] = context.value;
    },
  });
  const api = store.getModule(SORTING_MODULE_NAME)?.api as SortingApi<string>;

  return { store, api };
}

const order = (store: ReturnType<typeof make>["store"]) => store.getNavigationOrder().rowIds;

describe("sorting module", () => {
  it("sorts text naturally and keeps null last, never mutating rows", () => {
    const { store, api } = make();
    const original = store.getState().rows;

    api.setSorting([{ columnId: "name", direction: "asc" }]);
    expect(order(store)).toEqual([4, 2, 3, 1]);
    expect(store.getState().rows).not.toBe(original);
    expect(base.map((r) => r.id)).toEqual([1, 2, 3, 4]);

    api.setSorting([{ columnId: "age", direction: "desc" }]);
    expect(order(store)).toEqual([1, 2, 4, 3]);
  });

  it("is stable for ties and supports multi-column priority", () => {
    const { store, api } = make();

    api.setSorting([{ columnId: "age", direction: "asc" }]);
    expect(order(store)).toEqual([2, 4, 1, 3]);

    api.setSorting([
      { columnId: "team", direction: "asc" },
      { columnId: "name", direction: "desc" },
    ]);
    expect(order(store)).toEqual([2, 4, 1, 3]);
  });

  it("cycles toggleSort asc → desc → none, honoring descFirst and multi", () => {
    const { store, api } = make({}, base, [
      columns[0] as GridColumn<Row, string>,
      { id: "age", getValue: (r) => r.age, sort: { descFirst: true } },
      columns[2] as GridColumn<Row, string>,
    ]);

    api.toggleSort("name");
    expect(api.getSorting()).toEqual([{ columnId: "name", direction: "asc" }]);
    api.toggleSort("name");
    expect(api.getSorting()).toEqual([{ columnId: "name", direction: "desc" }]);
    api.toggleSort("name");
    expect(api.getSorting()).toEqual([]);

    api.toggleSort("age");
    expect(api.getSorting()).toEqual([{ columnId: "age", direction: "desc" }]);
    api.toggleSort("team", { multi: true });
    expect(api.getSorting().map((i) => i.columnId)).toEqual(["age", "team"]);
    api.toggleSort("age", { multi: true });
    expect(api.getSorting()).toEqual([
      { columnId: "age", direction: "asc" },
      { columnId: "team", direction: "asc" },
    ]);
    api.toggleSort("age");
    expect(order(store)).toBeDefined();
  });

  it("supports custom comparators, sortValue and sortUndefined first", () => {
    const { store, api } = make({}, base, [
      {
        id: "name",
        getValue: (r) => r.name,
        sort: { value: (r) => r.name.length, comparator: (a, b) => (a as number) - (b as number) },
      },
      { id: "age", getValue: (r) => r.age, sort: { undefined: "first" } },
    ]);

    api.setSorting([{ columnId: "age", direction: "asc" }]);
    expect(order(store)[0]).toBe(3);
    api.setSorting([{ columnId: "name", direction: "asc" }]);
    // Shortest names first; the 6-character ties keep source order.
    expect(order(store)).toEqual([2, 3, 4, 1]);
  });

  it("ignores columns marked sortable: false and unknown columns", () => {
    const { store, api } = make({}, base, [
      { id: "name", getValue: (r) => r.name, sort: { sortable: false } },
    ]);

    api.setSorting([
      { columnId: "name", direction: "asc" },
      { columnId: "nope", direction: "asc" },
    ]);
    expect(order(store)).toEqual([1, 2, 3, 4]);
  });

  it("manual mode stores the model but keeps the app's order", () => {
    const { store, api } = make({ manual: true });
    const listener = vi.fn();

    store.getModule(SORTING_MODULE_NAME)?.subscribe(listener);
    api.setSorting([{ columnId: "name", direction: "asc" }]);

    expect(order(store)).toEqual([1, 2, 3, 4]);
    expect(api.getSorting()).toHaveLength(1);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("starts from the initial model and re-sorts when source rows are replaced", () => {
    const { store, api } = make({ initial: [{ columnId: "age", direction: "asc" }] });

    expect(order(store)).toEqual([2, 4, 1, 3]);

    store.updateView({ rows: [...base, { id: 5, name: "z", age: 1, team: "c" }] });
    expect(order(store)).toEqual([5, 2, 4, 1, 3]);
    expect(store.getSourceRowCount()).toBe(5);
    expect(store.getRowSourceIndex(5)).toBe(4);
    api.clearSorting();
    expect(order(store)).toEqual([1, 2, 3, 4, 5]);
  });

  it("keeps selection by ID across a sort and clamps nothing when the row survives", () => {
    const { store, api } = make();

    store.selectCell(createCellAddress(3, "name"));
    api.setSorting([{ columnId: "name", direction: "asc" }]);

    expect(store.getState().activeCell).toEqual(createCellAddress(3, "name"));
    expect(store.getNavigationOrder().getRowIndex(3)).toBe(2);
  });

  it("pins the row being edited until the edit ends, then moves it", async () => {
    const { store, api } = make({ initial: [{ columnId: "name", direction: "asc" }] });

    expect(order(store)).toEqual([4, 2, 3, 1]);

    const started = store.beginEdit(createCellAddress(4, "name"));

    if (started.status !== "started") {
      throw new Error("edit");
    }

    store.updateDraft(started.session.id, "zzz");
    api.toggleSort("name");
    api.toggleSort("name");
    api.setSorting([{ columnId: "name", direction: "asc" }]);

    // The committed value would sort last, but the row stays put while editing.
    expect(order(store)[0]).toBe(4);
    await store.commitEdit(started.session.id);
    expect(order(store)).toEqual([2, 3, 1, 4]);
  });

  it("does not re-run the sort when an unsorted column is edited", async () => {
    const compare = vi.fn((a: unknown, b: unknown) => String(a).localeCompare(String(b)));
    const { store } = make(
      { initial: [{ columnId: "name", direction: "asc" }] },
      base.map((r) => ({ ...r })),
      [
        { id: "name", getValue: (r) => r.name, sort: { comparator: compare } },
        { id: "age", getValue: (r) => r.age },
        { id: "team", getValue: (r) => r.team },
      ],
    );

    compare.mockClear();

    const started = store.beginEdit(createCellAddress(1, "team"));

    if (started.status !== "started") {
      throw new Error("edit");
    }

    store.updateDraft(started.session.id, "zzz");
    await store.commitEdit(started.session.id);

    expect(compare).not.toHaveBeenCalled();

    const sorted = store.beginEdit(createCellAddress(1, "name"));

    if (sorted.status !== "started") {
      throw new Error("edit");
    }

    store.updateDraft(sorted.session.id, "aaa");
    await store.commitEdit(sorted.session.id);
    expect(compare).toHaveBeenCalled();
    expect(order(store)[0]).toBe(1);
  });

  it("patchRows applies to the source rows", () => {
    const { store, api } = make({ initial: [{ columnId: "name", direction: "asc" }] });

    store.patchRows({ upsert: [{ id: 2, name: "aaa", age: 1, team: "a" }] });
    expect(order(store)[0]).toBe(2);
    store.patchRows({ remove: [2] });
    expect(store.getSourceRowCount()).toBe(3);
    void api;
  });
});
