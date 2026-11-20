import { describe, expect, it, vi } from "vitest";
import { createCellAddress } from "../src/foundation/index.js";
import { createGridStore } from "../src/grid/index.js";
import type { GridModule, GridColumn, ViewStage } from "../src/index.js";
import { createIdentityStage, orderViewStages, runViewPipeline } from "../src/modules/index.js";

type Row = { id: number; name: string };

const rows: Row[] = [
  { id: 1, name: "Ada" },
  { id: 2, name: "Grace" },
  { id: 3, name: "Linus" },
];
const columns: readonly GridColumn<Row, string>[] = [{ id: "name", getValue: (r) => r.name }];

type LockApi = { lock(rowId: number): void; isLocked(rowId: number): boolean };

/** Test-only sample feature: rows can be locked, which makes their cells read-only. */
function lockedRows(): GridModule<Row, number, string, LockApi, ReadonlySet<number>> {
  return {
    name: "locked-rows",
    init(kernel) {
      let locked: ReadonlySet<number> = new Set();
      const listeners = new Set<() => void>();

      return {
        api: {
          lock(rowId) {
            locked = new Set([...locked, rowId]);
            kernel.notifyCells([createCellAddress(rowId, "name")]);
            for (const listener of listeners) {
              listener();
            }
          },
          isLocked: (rowId) => locked.has(rowId),
        },
        getState: () => locked,
        subscribe(listener) {
          listeners.add(listener);

          return () => listeners.delete(listener);
        },
      };
    },
  };
}

function create(
  modules: readonly GridModule<Row, number, string, unknown, unknown>[],
  commit?: () => void,
) {
  return createGridStore<Row, number, string>({
    rows,
    columns,
    getRowId: (r) => r.id,
    modules,
    ...(commit ? { commitCellChanges: commit } : {}),
  });
}

describe("grid modules", () => {
  it("exposes a typed API, state and subscription per module", () => {
    const store = create([lockedRows()]);
    const handle = store.getModule("locked-rows");

    if (!handle) {
      throw new Error("module missing");
    }

    const listener = vi.fn();
    const cellListener = vi.fn();

    handle.subscribe(listener);
    store.subscribeCell(createCellAddress(1, "name"), cellListener);
    (handle.api as LockApi).lock(1);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(cellListener).toHaveBeenCalledTimes(1);
    expect((handle.getState() as ReadonlySet<number>).has(1)).toBe(true);
    expect(store.getModule("missing")).toBeUndefined();
  });

  it("rejects duplicate module names", () => {
    expect(() => create([lockedRows(), lockedRows()])).toThrow(/Duplicate module name/);
  });

  it("calls onViewChange and onDispose", () => {
    const onViewChange = vi.fn();
    const onDispose = vi.fn();
    const store = create([{ name: "spy", init: () => ({ api: {}, onViewChange, onDispose }) }]);

    store.updateView({ rows: [rows[0] as Row] });
    expect(onViewChange).toHaveBeenCalledWith({ rowsChanged: true, columnsChanged: false });

    store.dispose();
    expect(onDispose).toHaveBeenCalledTimes(1);
  });

  it("commits through the application callback under the write lock", async () => {
    const commit = vi.fn();
    let kernelRef: Parameters<GridModule<Row, number, string>["init"]>[0] | undefined;
    const store = create(
      [
        {
          name: "writer",
          init(kernel) {
            kernelRef = kernel;

            return { api: {} };
          },
        },
      ],
      commit,
    );
    const touched = vi.fn();

    store.subscribeCell(createCellAddress(1, "name"), touched);

    const change = {
      cell: createCellAddress(1, "name"),
      row: rows[0] as Row,
      column: columns[0] as GridColumn<Row, string>,
      previousValue: "Ada",
      value: "X",
    };

    await expect(kernelRef?.commitCellChanges([change as never])).resolves.toEqual({
      status: "committed",
    });
    expect(commit).toHaveBeenCalledTimes(1);
    expect(touched).toHaveBeenCalledTimes(1);
  });

  it("lets a module read snapshots and touch or notify cells", () => {
    let kernelRef: Parameters<GridModule<Row, number, string>["init"]>[0] | undefined;
    const store = create([
      {
        name: "reader",
        init: (kernel) => {
          kernelRef = kernel;

          return { api: {} };
        },
      },
    ]);
    const cellListener = vi.fn();

    store.subscribeCell(createCellAddress(2, "name"), cellListener);

    expect(kernelRef?.getState().rows).toHaveLength(3);
    expect(kernelRef?.getNavigationOrder().rowIds).toEqual([1, 2, 3]);
    expect(kernelRef?.getCapabilities().editable).toBe(true);
    expect(kernelRef?.isCellEditable(createCellAddress(2, "name"))).toBe(true);

    kernelRef?.notifyCells([createCellAddress(2, "name")]);
    kernelRef?.touchDataCells([{ cell: createCellAddress(2, "name") }]);

    expect(cellListener).toHaveBeenCalledTimes(2);
    expect(store.getCellVersion(createCellAddress(2, "name"))).toBeGreaterThan(0);
  });

  it("returns a no-op subscription for modules without subscribe", () => {
    const store = create([{ name: "plain", init: () => ({ api: { x: 1 } }) }]);
    const unsubscribe = store.getModule("plain")?.subscribe(() => {});

    expect(typeof unsubscribe).toBe("function");
    unsubscribe?.();
    expect(store.getModule("plain")?.getState()).toBeUndefined();
  });

  it("reports not-configured without a commit callback", async () => {
    let kernelRef: Parameters<GridModule<Row, number, string>["init"]>[0] | undefined;

    create([
      {
        name: "w",
        init: (kernel) => {
          kernelRef = kernel;

          return { api: {} };
        },
      },
    ]);

    await expect(kernelRef?.commitCellChanges([])).resolves.toEqual({ status: "not-configured" });
  });
});

describe("view pipeline", () => {
  const sortDesc: ViewStage<Row, number> = {
    stage: "sort",
    apply: (ids) => [...ids].sort((a, b) => b - a),
  };
  const dropOne: ViewStage<Row, number> = {
    stage: "filter",
    apply: (ids, ctx) => ids.filter((id) => ctx.getRow(id)?.name !== "Ada"),
  };
  const getRow = (id: number) => rows.find((r) => r.id === id);

  it("orders stages canonically regardless of listing order", () => {
    expect(orderViewStages([sortDesc, dropOne]).map((s) => s.stage)).toEqual(["filter", "sort"]);
    expect(runViewPipeline([1, 2, 3], [sortDesc, dropOne], getRow)).toEqual([3, 2]);
  });

  it("is the identity with no stages and for the identity stage", () => {
    expect(runViewPipeline([1, 2, 3], [], getRow)).toEqual([1, 2, 3]);
    expect(runViewPipeline([1, 2, 3], [createIdentityStage("sort")], getRow)).toEqual([1, 2, 3]);
  });

  it("rejects two stages of the same kind", () => {
    expect(() => orderViewStages([sortDesc, { ...sortDesc }])).toThrow(/one view stage per kind/);
  });

  it("exposes deriveRowOrder through the store", () => {
    const store = create([
      { name: "f", init: () => ({ api: {}, deriveView: dropOne }) },
      { name: "s", init: () => ({ api: {}, deriveView: sortDesc }) },
    ]);

    expect(store.deriveRowOrder([1, 2, 3])).toEqual([3, 2]);
  });
});

describe("runViewPipeline defaults", () => {
  it("gives stages empty column lookups when none are supplied", () => {
    const stage: ViewStage<Row, number> = {
      stage: "filter",
      apply: (ids, ctx) =>
        ctx.getColumn(undefined as never) === undefined &&
        ctx.getColumns().length === 0 &&
        ctx.getSourceIndex(1) === undefined
          ? ids
          : [],
    };

    expect(runViewPipeline([1, 2], [stage], () => undefined)).toEqual([1, 2]);
  });
});
