import { describe, expect, it, vi } from "vitest";
import { createCellAddress } from "../src/foundation/index.js";
import { createGridStore } from "../src/grid/index.js";
import type { GridColumn } from "../src/index.js";

type Person = { id: number; name: string };

const rows: readonly Person[] = [
  { id: 1, name: "Ada" },
  { id: 2, name: "Grace" },
];
const columns: readonly GridColumn<Person, string>[] = [{ id: "name", getValue: (r) => r.name }];
const cellA = createCellAddress(1, "name");
const cellB = createCellAddress(2, "name");

function create(onListenerError?: Parameters<typeof createGridStore>[0]["onListenerError"]) {
  return createGridStore({
    rows,
    columns,
    getRowId: (r: Person) => r.id,
    ...(onListenerError ? { onListenerError } : {}),
  });
}

describe("listener isolation", () => {
  it("runs every listener when one throws and rethrows after the pass", () => {
    const store = create();
    const first = vi.fn(() => {
      throw new Error("boom");
    });
    const second = vi.fn();
    const stateListener = vi.fn();

    store.subscribeCell(cellA, first);
    store.subscribeCell(cellA, second);
    store.subscribe(stateListener);

    expect(() => store.selectCell(cellA)).toThrow("boom");
    expect(second).toHaveBeenCalledTimes(1);
    expect(stateListener).toHaveBeenCalledTimes(1);
    expect(store.getState().activeCell).toEqual(cellA);
  });

  it("rethrows an AggregateError for several failures", () => {
    const store = create();

    store.subscribeCell(cellA, () => {
      throw new Error("one");
    });
    store.subscribe(() => {
      throw new Error("two");
    });

    let caught: unknown;

    try {
      store.selectCell(cellA);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(AggregateError);
    expect((caught as AggregateError).errors).toHaveLength(2);
  });

  it("drains deferred selection commands in the same pass even when a listener throws", () => {
    const store = create();
    let deferred = false;

    store.subscribe((state) => {
      if (state.activeCell && !deferred) {
        deferred = true;
        store.selectCell(cellB);
      }
    });
    let threw = false;

    store.subscribeCell(cellA, () => {
      if (!threw) {
        threw = true;
        throw new Error("boom");
      }
    });

    expect(() => store.selectCell(cellA)).toThrow("boom");
    expect(store.getState().activeCell).toEqual(cellB);

    // The next unrelated pass is clean.
    expect(() => store.selectCell(null)).not.toThrow();
  });

  it("reports to onListenerError and rethrows nothing", () => {
    const onError = vi.fn();
    const store = create(onError);
    const ok = vi.fn();

    store.subscribeCell(cellA, () => {
      throw new Error("cell");
    });
    store.subscribeCell(cellA, ok);
    store.subscribe(() => {
      throw new Error("state");
    });

    expect(() => store.selectCell(cellA)).not.toThrow();
    expect(ok).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledTimes(2);
    expect(onError.mock.calls.map((call) => (call[1] as { source: string }).source)).toEqual([
      "state",
      "cell",
    ]);
  });

  it("isolates sizing and history listeners", () => {
    const store = create();
    const ok = vi.fn();

    store.subscribeSizing(() => {
      throw new Error("sizing");
    });
    store.subscribeSizing(ok);

    expect(() => store.setColumnWidth("name", 200)).toThrow("sizing");
    expect(ok).toHaveBeenCalledTimes(1);
  });
});
