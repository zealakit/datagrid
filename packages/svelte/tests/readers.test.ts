// @vitest-environment jsdom
import { flushSync } from "svelte";
// @ts-expect-error Svelte's internal client runtime ships no types.
import * as internal from "svelte/internal/client";
import { afterEach, describe, expect, it } from "vitest";
import {
  createDataGrid,
  dataGridCell,
  dataGridRange,
  dataGridState,
  dataGridView,
} from "../src/index.js";

const cleanups: (() => void)[] = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) {
    cleanup();
  }
});

type Row = { id: number; name: string };

function make() {
  return createDataGrid<Row, number, string>({
    rows: [
      { id: 1, name: "a" },
      { id: 2, name: "b" },
    ],
    columns: [{ id: "name", getValue: (row) => row.name }],
    getRowId: (row) => row.id,
  });
}

/** Runs `body` inside a Svelte effect root so reader reads become subscriptions. */
function track<T>(read: () => T): { readonly runs: T[] } {
  const runs: T[] = [];
  const { effect_root, user_effect } = internal as unknown as {
    effect_root: (body: () => void) => () => void;
    user_effect: (body: () => void) => void;
  };
  const stop = effect_root(() => {
    user_effect(() => {
      runs.push(read());
    });
  });

  cleanups.push(stop);
  flushSync();

  return { runs };
}

describe("svelte readers", () => {
  it("rerun a reaction when the state changes", () => {
    const grid = make();
    const state = dataGridState(grid);
    const seen = track(() => state.current.activeCell);

    expect(seen.runs).toEqual([null]);

    grid.selectCell({ rowId: 2, columnId: "name" });
    flushSync();

    expect(seen.runs.at(-1)).toEqual({ rowId: 2, columnId: "name" });
  });

  it("the view reader follows row updates and the range reader follows ranges", () => {
    const grid = make();
    const view = dataGridView(grid);
    const range = dataGridRange(grid);
    const rows = track(() => view.current.rows.length);
    const ranges = track(() => range.current?.rowEnd ?? null);

    grid.updateView({ rows: [...grid.getView().rows, { id: 3, name: "c" }] });
    flushSync();
    expect(rows.runs.at(-1)).toBe(3);

    grid.setRange({ rowId: 1, columnId: "name" }, { rowId: 2, columnId: "name" });
    flushSync();
    expect(ranges.runs.at(-1)).toBe(2);
  });

  it("a cell reader reruns only for its own cell", () => {
    const grid = make();
    const first = dataGridCell(grid, { rowId: 1, columnId: "name" });
    const second = dataGridCell(grid, { rowId: 2, columnId: "name" });
    const firstRuns = track(() => first.state.active);
    const secondRuns = track(() => second.state.active);

    grid.selectCell({ rowId: 1, columnId: "name" });
    flushSync();

    expect(firstRuns.runs).toEqual([false, true]);
    // The second cell was not notified at all.
    expect(secondRuns.runs).toEqual([false]);
    expect(first.attrs.tabindex).toBe(0);
    expect(second.attrs.tabindex).toBe(-1);
    expect(first.attrs["aria-selected"]).toBe(true);
  });

  it("reads outside a reaction without subscribing", () => {
    const grid = make();

    expect(dataGridState(grid).current.activeCell).toBeNull();
    expect(dataGridCell(grid, { rowId: 1, columnId: "name" }).state.editable).toBe(true);
  });
});
