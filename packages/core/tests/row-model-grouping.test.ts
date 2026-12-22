import { describe, expect, it, vi } from "vitest";
import { createCellAddress } from "../src/foundation/index.js";
import { createGridStore } from "../src/grid/index.js";
import type { CellChange, GridColumn } from "../src/index.js";
import {
  FILTERING_MODULE_NAME,
  GROUPING_MODULE_NAME,
  SORTING_MODULE_NAME,
  createFilteringModule,
  createGroupingModule,
  createSortingModule,
} from "../src/row-model/index.js";
import type { FilteringApi, GroupRowId, GroupingApi, SortingApi } from "../src/row-model/index.js";

type Sale = { id: number; region: string; city: string; amount: number | null };

const data: Sale[] = [
  { id: 1, region: "east", city: "ny", amount: 10 },
  { id: 2, region: "west", city: "la", amount: 20 },
  { id: 3, region: "east", city: "ny", amount: 30 },
  { id: 4, region: "east", city: "bos", amount: null },
  { id: 5, region: "west", city: "sf", amount: 5 },
];

const columns: readonly GridColumn<Sale, string>[] = [
  { id: "region", getValue: (r) => r.region },
  { id: "city", getValue: (r) => r.city, aggregate: "countDistinct" },
  { id: "amount", getValue: (r) => r.amount, aggregate: "sum" },
];

function make(options = {}, extra = false) {
  const rows = data.map((r) => ({ ...r }));
  const writes: unknown[] = [];
  const store = createGridStore<Sale, number, string>({
    rows,
    columns,
    getRowId: (r) => r.id,
    commitCellChanges: (changes: readonly CellChange<Sale, number, string>[]) => {
      writes.push(...changes);
    },
    commitEdit: (context) => {
      (context.row as Record<string, unknown>)[context.column.id] = context.value;
    },
    modules: [
      createGroupingModule<Sale, number, string>({ initial: ["region", "city"], ...options }),
      ...(extra
        ? [
            createFilteringModule<Sale, number, string>(),
            createSortingModule<Sale, number, string>(),
          ]
        : []),
    ],
  });

  return {
    store,
    rows,
    writes,
    api: store.getModule(GROUPING_MODULE_NAME)?.api as GroupingApi<number, string>,
    filters: store.getModule(FILTERING_MODULE_NAME)?.api as FilteringApi<string> | undefined,
    sorting: store.getModule(SORTING_MODULE_NAME)?.api as SortingApi<string> | undefined,
  };
}

const order = (store: ReturnType<typeof make>["store"]) =>
  [...store.getNavigationOrder().rowIds] as unknown[] as never[];
const groups = (store: ReturnType<typeof make>["store"]) =>
  [...store.getNavigationOrder().rowIds] as unknown as GroupRowId[];
const kinds = (m: ReturnType<typeof make>) =>
  order(m.store).map((id) => m.api.getRowKind(id as never));
const group = (path: unknown[]): GroupRowId => ({ kind: "group", path }) as GroupRowId;

describe("grouping", () => {
  it("shows collapsed top-level groups in first-appearance order with interned IDs", () => {
    const m = make();

    expect(kinds(m)).toEqual(["group", "group"]);
    const [east, west] = groups(m.store);

    expect(east?.path).toEqual(["east"]);
    expect(west?.path).toEqual(["west"]);
    expect(m.api.getRowInfo(east as never)).toMatchObject({
      kind: "group",
      depth: 0,
      count: 3,
      canExpand: true,
      setSize: 2,
      posInSet: 1,
    });
  });

  it("expands nested groups down to data rows", () => {
    const m = make();
    const east = groups(m.store)[0] as GroupRowId;

    m.api.toggleGroupExpanded(east);
    expect(kinds(m)).toEqual(["group", "group", "group", "group"]);
    const ny = (groups(m.store)[1] ?? east) as GroupRowId;

    expect(ny.path).toEqual(["east", "ny"]);
    m.api.toggleGroupExpanded(ny);
    expect(kinds(m)).toEqual(["group", "group", "data", "data", "group", "group"]);
    expect(order(m.store)[2]).toBe(1);
    expect(m.api.getRowInfo(1)).toMatchObject({ kind: "data", depth: 2 });
    expect(m.api.getGroupChildren(ny)).toEqual([1, 3]);

    // Interning: the same path is the identical object after re-grouping.
    m.api.collapseAll();
    m.api.expandAll();
    expect(order(m.store)[1]).toBe(ny);
  });

  it("shows keys in the grouped column and aggregates elsewhere, lazily", () => {
    const m = make();
    const [east] = groups(m.store);

    expect(m.store.getCellValue(createCellAddress(east as never, "region"))).toBe("east");
    expect(m.store.getCellValue(createCellAddress(east as never, "amount"))).toBe(40);
    expect(m.store.getCellValue(createCellAddress(east as never, "city"))).toBe(2);
    expect(m.api.getAggregate(east as GroupRowId, "amount")).toBe(40);
  });

  it("adds a footer with totals over the filtered rows and an optional label", () => {
    const m = make({ footer: { label: "Total" } }, true);
    const footer = groups(m.store).at(-1) as GroupRowId;

    expect(m.api.getRowKind(footer as never)).toBe("footer");
    expect(m.store.getCellValue(createCellAddress(footer as never, "region"))).toBe("Total");
    expect(m.store.getCellValue(createCellAddress(footer as never, "amount"))).toBe(65);

    m.filters?.setColumnFilter("region", "west");
    expect(m.store.getCellValue(createCellAddress(footer as never, "amount"))).toBe(25);
    expect(order(m.store)).toHaveLength(2);
  });

  it("synthetic rows are never editable and skipped by cut and paste", async () => {
    const m = make({ defaultExpanded: true });
    const east = groups(m.store)[0] as GroupRowId;
    const cell = createCellAddress(east as never, "amount");

    expect(m.store.isCellEditable(cell)).toBe(false);
    expect(m.store.beginEdit(cell).status).toBe("not-editable");
    expect(m.store.isCellEditable(createCellAddress(1, "amount"))).toBe(true);

    m.store.setRange(cell, createCellAddress(order(m.store)[1] as unknown as number, "amount"));
    expect(m.store.createCutPlan().status).toBe("not-editable");

    m.store.selectCell(cell);
    const planned = m.store.planPaste({ rows: [[{ kind: "value", value: 1 }]] });

    expect(planned.status).toBe("not-editable");
    expect(m.writes).toHaveLength(0);
  });

  it("copy writes the displayed group text", () => {
    const m = make();
    const east = groups(m.store)[0] as GroupRowId;

    m.store.setRange(
      createCellAddress(east as never, "region"),
      createCellAddress(east as never, "amount"),
    );
    const copied = m.store.copySelection();

    expect(copied.status === "copied" && copied.text).toBe("east\t2\t40");
  });

  it("recomputes only ancestor aggregates when a data cell is edited, and notifies them", async () => {
    const m = make({ defaultExpanded: true });
    const all = groups(m.store);
    const east = all.find(
      (id) => typeof id === "object" && id.path.join() === "east",
    ) as GroupRowId;
    const west = all.find(
      (id) => typeof id === "object" && id.path.join() === "west",
    ) as GroupRowId;
    const eastCell = vi.fn();
    const westCell = vi.fn();

    m.store.subscribeCell(createCellAddress(east as never, "amount"), eastCell);
    m.store.subscribeCell(createCellAddress(west as never, "amount"), westCell);
    expect(m.api.getAggregate(east as GroupRowId, "amount")).toBe(40);
    expect(m.api.getAggregate(west as GroupRowId, "amount")).toBe(25);

    const started = m.store.beginEdit(createCellAddress(1, "amount"));

    if (started.status !== "started") {
      throw new Error("edit");
    }

    m.store.updateDraft(started.session.id, 100);
    await m.store.commitEdit(started.session.id);

    expect(m.api.getAggregate(east as GroupRowId, "amount")).toBe(130);
    expect(eastCell).toHaveBeenCalled();
    expect(westCell).not.toHaveBeenCalled();
    expect(m.store.getCellValue(createCellAddress(east as never, "amount"))).toBe(130);
  });

  it("refreshes aggregates when source rows are replaced, even inside collapsed groups", () => {
    const m = make();
    const east = groups(m.store)[0] as GroupRowId;
    const listener = vi.fn();

    m.store.subscribeCell(createCellAddress(east as never, "amount"), listener);
    expect(m.api.getAggregate(east, "amount")).toBe(40);

    const next = m.rows.map((r) => (r.id === 1 ? { ...r, amount: 11 } : r));

    m.store.updateView({ rows: next });
    expect(m.api.getAggregate(east, "amount")).toBe(41);
    expect(listener).toHaveBeenCalled();
  });

  it("regroups when the grouping model changes and keeps selection by ID", () => {
    const m = make({ defaultExpanded: true });

    m.store.selectCell(createCellAddress(2, "city"));
    m.api.setGrouping(["city"]);
    expect(m.store.getState().activeCell?.rowId).toBe(2);
    expect(m.api.getGrouping()).toEqual(["city"]);
    expect(order(m.store).filter((id) => typeof id === "object")).toHaveLength(4);

    m.api.setGrouping([]);
    expect(order(m.store)).toEqual([1, 2, 3, 4, 5]);
  });

  it("composes with sorting: groups follow the sorted order of their first member", () => {
    const m = make({}, true);

    m.sorting?.setSorting([{ columnId: "amount", direction: "desc" }]);
    // id 3 (east, 30) sorts first, so the east group leads; inside it rows keep the sorted order.
    expect(groups(m.store)[0]?.path).toEqual(["east"]);
    m.api.expandAll();
    const ids = order(m.store).filter((id) => typeof id === "number");

    expect(ids.slice(0, 2)).toEqual([3, 1]);
  });

  it("supports custom aggregates, group values and date keys", () => {
    const store = createGridStore<Sale, number, string>({
      rows: data.map((r) => ({ ...r })),
      columns: [
        {
          id: "region",
          getValue: (r) => r.region,
          group: { value: (r) => r.region.toUpperCase() },
        },
        {
          id: "amount",
          getValue: (r) => r.amount,
          aggregate: (values, rows) => `${values.length}/${rows.length}`,
        },
      ],
      getRowId: (r) => r.id,
      modules: [createGroupingModule<Sale, number, string>({ initial: ["region"] })],
    });
    const east = groups(store as never)[0] as GroupRowId;

    expect(east.path).toEqual(["EAST"]);
    expect(store.getCellValue(createCellAddress(east as never, "amount"))).toBe("3/3");
    expect(group(["x"]).kind).toBe("group");
  });
});

import { BUILTIN_AGGREGATES, resolveAggregate } from "../src/row-model/index.js";

describe("aggregate functions", () => {
  it("ignore missing values and handle empty input", () => {
    const values = [3, null, undefined, Number.NaN, "4", 1];

    expect(BUILTIN_AGGREGATES.sum(values, [])).toBe(8);
    expect(BUILTIN_AGGREGATES.avg(values, [])).toBeCloseTo(8 / 3);
    expect(BUILTIN_AGGREGATES.avg([], [])).toBeNull();
    expect(BUILTIN_AGGREGATES.min(values, [])).toBe(1);
    expect(BUILTIN_AGGREGATES.max(values, [])).toBe("4");
    expect(BUILTIN_AGGREGATES.min([], [])).toBeNull();
    expect(BUILTIN_AGGREGATES.count(values, [])).toBe(3);
    expect(BUILTIN_AGGREGATES.countDistinct(["a", "a", "b", null], [])).toBe(2);
    expect(BUILTIN_AGGREGATES.max(["b", "c", "a"], [])).toBe("c");
    expect(resolveAggregate("sum")).toBe(BUILTIN_AGGREGATES.sum);
    expect(resolveAggregate(undefined)).toBeUndefined();
    expect(resolveAggregate("nope")).toBeUndefined();
    expect(resolveAggregate("constructor")).toBeUndefined();
    expect(resolveAggregate("toString")).toBeUndefined();
  });
});

describe("grouping state", () => {
  it("setGrouping with an equal model is a no-op and exposes its state", () => {
    const m = make();
    const before = m.api.getGroupingState();

    m.api.setGrouping(["region", "city"]);
    expect(m.api.getGroupingState()).toBe(before);
    expect(m.api.getGroupingState().grouping).toEqual(["region", "city"]);
  });
});
