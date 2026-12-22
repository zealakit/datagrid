import * as fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { inferSeries } from "../src/fill/index.js";
import { createGridStore } from "../src/grid/index.js";
import type { CellChange, GridColumn } from "../src/index.js";
import { handleKeyboardInput } from "../src/keyboard/index.js";
import { SEARCH_MODULE_NAME, createSearchModule } from "../src/row-model/index.js";
import type { SearchApi } from "../src/row-model/index.js";

type Row = { id: number; a: unknown; b: unknown; c: unknown };

function makeRows(): Row[] {
  return [
    { id: 1, a: 1, b: "Item 1", c: "x" },
    { id: 2, a: 2, b: "Item 2", c: "y" },
    { id: 3, a: null, b: null, c: null },
    { id: 4, a: null, b: null, c: null },
    { id: 5, a: null, b: null, c: null },
  ];
}

const keys = ["a", "b", "c"] as const;

function make(
  options: {
    columns?: GridColumn<Row, string>[];
    editable?: (cell: { rowId: number; columnId: string }) => boolean;
    validate?: (change: CellChange<Row, number, string>) => boolean;
    withSearch?: boolean;
    onValidate?: () => void | Promise<void>;
  } = {},
) {
  let data = makeRows();
  const commits: CellChange<Row, number, string>[][] = [];
  const store = createGridStore<Row, number, string>({
    rows: data,
    columns:
      options.columns ??
      keys.map((key) => ({ id: key, getValue: (row: Row) => row[key] }) as GridColumn<Row, string>),
    getRowId: (row) => row.id,
    commitCellChanges: (changes) => {
      commits.push([...changes]);
      data = data.map((row) => {
        const mine = changes.filter((change) => change.cell.rowId === row.id);

        return mine.length === 0
          ? row
          : { ...row, ...Object.fromEntries(mine.map((c) => [c.cell.columnId, c.value])) };
      });
      store.updateView({ rows: data });
    },
    ...(options.editable ? { isCellEditable: options.editable } : {}),
    ...(options.onValidate
      ? {
          validateCellChange: async () => {
            await options.onValidate?.();

            return { valid: true as const };
          },
        }
      : {}),
    ...(options.validate
      ? {
          validateCellChange: (change: CellChange<Row, number, string>) =>
            options.validate?.(change)
              ? { valid: true as const }
              : { valid: false as const, error: "bad" },
        }
      : {}),
    ...(options.withSearch ? { modules: [createSearchModule<Row, number, string>()] } : {}),
  });

  return {
    store,
    commits,
    data: () => data,
    search: store.getModule(SEARCH_MODULE_NAME)?.api as SearchApi<number, string> | undefined,
  };
}

const cell = (rowId: number, columnId: string) => ({ rowId, columnId });
const range = (r0: number, c0: string, r1: number, c1: string) => ({
  anchor: cell(r0, c0),
  focus: cell(r1, c1),
});

describe("series inference", () => {
  it("continues numbers, dates and trailing-number text", () => {
    expect(inferSeries([1, 2])?.(0)).toBe(3);
    expect(inferSeries([10, 8])?.(1)).toBe(4);
    expect(inferSeries([0.1, 0.2])?.(1)).toBe(0.4);
    expect(inferSeries([5])).toBeNull();
    expect(inferSeries([1, 2, 4])).toBeNull();
    expect(inferSeries(["Item 1", "Item 2"])?.(0)).toBe("Item 3");
    expect(inferSeries(["Item 9"])?.(0)).toBe("Item 10");
    expect(inferSeries(["a01", "a02"])?.(0)).toBe("a03");
    expect(inferSeries(["a", "b"])).toBeNull();
    expect(inferSeries(["x1", "y2"])).toBeNull();
    expect(inferSeries([])).toBeNull();
    expect(inferSeries([1, "a"])).toBeNull();

    const days = inferSeries([new Date(2024, 0, 1), new Date(2024, 0, 8)])?.(0) as Date;
    const months = inferSeries([new Date(2024, 0, 15), new Date(2024, 1, 15)])?.(1) as Date;

    expect(days.getDate()).toBe(15);
    expect(months.getMonth()).toBe(3);
    expect(
      inferSeries([new Date(2024, 0, 1), new Date(2024, 0, 3), new Date(2024, 0, 9)]),
    ).toBeNull();
  });

  it("extends a linear series of n values by k with the linear continuation", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -50, max: 50 }),
        fc.integer({ min: -9, max: 9 }).filter((step) => step !== 0),
        fc.integer({ min: 2, max: 6 }),
        fc.integer({ min: 1, max: 6 }),
        (start, step, n, k) => {
          const source = Array.from({ length: n }, (_, i) => start + step * i);
          const series = inferSeries(source);

          return series?.(k - 1) === start + step * (n - 1 + k);
        },
      ),
    );
  });
});

describe("fill", () => {
  it("fills down with a series as one history operation and one commit", async () => {
    const { store, commits, data } = make();
    const plan = store.planFill(range(1, "a", 2, "b"), range(1, "a", 5, "b"));

    expect(plan.status).toBe("ready");

    if (plan.status !== "ready") return;

    expect(plan.plan.direction).toBe("down");
    expect((await store.applyFill(plan.plan)).status).toBe("committed");
    expect(commits).toHaveLength(1);
    expect(data().map((row) => [row.a, row.b])).toEqual([
      [1, "Item 1"],
      [2, "Item 2"],
      [3, "Item 3"],
      [4, "Item 4"],
      [5, "Item 5"],
    ]);
    expect(store.getHistoryState().undoDepth).toBe(1);
    expect((await store.applyFill(plan.plan)).status).toBe("duplicate");
    await store.undo();
    expect(data()[4]?.a).toBeNull();
  });

  it("copies in copy mode, fills up and right, and falls back to copy without a pattern", async () => {
    const copy = make();
    const planned = copy.store.planFill(range(1, "a", 2, "a"), range(1, "a", 5, "a"), {
      mode: "copy",
    });

    if (planned.status !== "ready") throw new Error("expected a ready plan");

    await copy.store.applyFill(planned.plan);
    expect(copy.data().map((row) => row.a)).toEqual([1, 2, 1, 2, 1]);

    const right = make();
    const rightPlan = right.store.planFill(range(1, "a", 1, "a"), range(1, "a", 1, "c"));

    if (rightPlan.status !== "ready") throw new Error("expected a ready plan");

    expect(rightPlan.plan.direction).toBe("right");
    await right.store.applyFill(rightPlan.plan);
    expect(right.data()[0]).toMatchObject({ a: 1, b: 1, c: 1 });

    const reversed = make();
    const reversedPlan = reversed.store.planFill(range(3, "a", 3, "a"), range(1, "a", 3, "a"));

    if (reversedPlan.status !== "ready") throw new Error("expected a ready plan");

    expect(reversedPlan.plan.direction).toBe("up");
  });

  it("rejects bad shapes and blocked or oversized fills", async () => {
    const { store } = make({ editable: (c) => c.rowId !== 4 });

    expect(store.planFill(range(1, "a", 2, "a"), range(1, "a", 2, "a")).status).toBe(
      "nothing-to-fill",
    );
    expect(store.planFill(range(1, "a", 2, "a"), range(1, "a", 3, "b")).status).toBe(
      "invalid-direction",
    );
    expect(store.planFill(range(2, "a", 3, "a"), range(1, "a", 2, "a")).status).toBe(
      "invalid-range",
    );
    expect(
      store.planFill(range(1, "a", 1, "a"), range(1, "a", 5, "a"), { maxCells: 2 }).status,
    ).toBe("too-large");
    expect(store.planFill(range(1, "a", 2, "a"), range(1, "a", 5, "a")).status).toBe(
      "not-editable",
    );
  });

  it("uses a custom column fillSeries and reports validation errors per cell", async () => {
    const columns: GridColumn<Row, string>[] = [
      {
        id: "a",
        getValue: (row) => row.a,
        fillSeries: (values, index) => `${String(values[0])}-${index}`,
      },
    ];
    const custom = make({ columns });
    const planned = custom.store.planFill(range(1, "a", 1, "a"), range(1, "a", 3, "a"));

    if (planned.status !== "ready") throw new Error("expected a ready plan");

    await custom.store.applyFill(planned.plan);
    expect(custom.data().map((row) => row.a)).toEqual([1, "1-0", "1-1", null, null]);

    const strict = make({ validate: (change) => change.value !== 3 });
    const strictPlan = strict.store.planFill(range(1, "a", 2, "a"), range(1, "a", 4, "a"));

    if (strictPlan.status !== "ready") throw new Error("expected a ready plan");

    const result = await strict.store.applyFill(strictPlan.plan);

    expect(result.status).toBe("validation-failed");
    expect(strict.store.getCellError(cell(3, "a"))).toBe("bad");
    expect(strict.commits).toHaveLength(0);

    const listener = vi.fn();

    strict.store.subscribeCell(cell(3, "a"), listener);
    await strict.store.transaction((tx) => tx.set(cell(3, "a"), 99));
    expect(strict.store.getCellError(cell(3, "a"))).toBeUndefined();
    expect(listener).toHaveBeenCalled();
  });

  it("fills the selection down and right with copy semantics", async () => {
    const { store, data } = make();

    store.setRange(cell(1, "c"), cell(4, "c"));
    expect((await store.fillSelection("down")).status).toBe("committed");
    expect(data().map((row) => row.c)).toEqual(["x", "x", "x", "x", null]);
    expect((await store.fillSelection("right")).status).toBe("nothing-to-fill");

    const second = make();

    second.store.setRange(cell(1, "a"), cell(1, "c"));
    expect((await second.store.fillSelection("right")).status).toBe("committed");
    expect(second.data()[0]).toMatchObject({ a: 1, b: 1, c: 1 });

    const none = make();

    expect((await none.store.fillSelection("down")).status).toBe("no-selection");
  });
});

describe("write guards", () => {
  it("reports a commit failure when the data changes during validation", async () => {
    let bump = () => {};
    const { store } = make({
      onValidate: () => {
        bump();
      },
    });

    bump = () => {
      store.updateView({ rows: makeRows().map((row) => ({ ...row, c: "changed" })) });
    };

    const result = await store.transaction((tx) => tx.set(cell(3, "a"), 5));

    expect(result.status).toBe("commit-failed");
  });

  it("re-checks editability after validation", async () => {
    let editable = true;
    const { store } = make({
      editable: () => editable,
      onValidate: () => {
        editable = false;
      },
    });

    expect((await store.transaction((tx) => tx.set(cell(3, "a"), 5))).status).toBe("not-editable");
  });
});

describe("transaction", () => {
  it("groups writes into one commit and one labelled history operation", async () => {
    const { store, commits, data } = make();
    const result = await store.transaction(
      (tx) => {
        tx.set(cell(3, "a"), 10);
        tx.set(cell(3, "a"), 11);
        tx.set(cell(4, "b"), "z");
      },
      { label: "batch" },
    );

    expect(result.status).toBe("committed");
    expect(commits).toHaveLength(1);
    expect(data()[2]?.a).toBe(11);

    const undone = await store.undo();

    expect(undone.status === "undone" && undone.operation.type).toBe("transaction");
    expect(undone.status === "undone" && undone.operation.label).toBe("batch");
  });

  it("reports unchanged, invalid cells, aborted callbacks and read-only grids", async () => {
    const { store } = make();

    expect((await store.transaction(() => {})).status).toBe("unchanged");
    expect((await store.transaction((tx) => tx.set(cell(99, "a"), 1))).status).toBe("invalid-cell");
    expect(
      (
        await store.transaction(() => {
          throw new Error("no");
        })
      ).status,
    ).toBe("aborted");

    const blocked = make({ editable: () => false });

    expect((await blocked.store.transaction((tx) => tx.set(cell(1, "a"), 5))).status).toBe(
      "not-editable",
    );
  });
});

describe("tiling paste", () => {
  it("repeats the data over a range that is a multiple of it", async () => {
    const { store, data } = make();
    const text = { rows: [[{ kind: "value" as const, value: "q" }]] };

    store.setRange(cell(1, "c"), cell(5, "c"));

    const planned = store.planPaste(text, undefined, { fill: "tile" });

    if (planned.status !== "ready") throw new Error("expected a ready plan");

    await store.applyPaste(planned.plan);
    expect(data().map((row) => row.c)).toEqual(["q", "q", "q", "q", "q"]);

    const block = {
      rows: [[{ kind: "value" as const, value: 1 }], [{ kind: "value" as const, value: 2 }]],
    };

    store.setRange(cell(1, "a"), cell(4, "a"));

    const tiled = store.planPaste(block, undefined, { fill: "tile" });

    expect(tiled.status === "ready" && tiled.plan.data.rows.length).toBe(4);
    store.setRange(cell(1, "a"), cell(3, "a"));
    const untiled = store.planPaste(block, undefined, { fill: "tile" });

    expect(untiled.status === "ready" && untiled.plan.data.rows.length).toBe(2);
  });
});

describe("find and replace", () => {
  it("replaces all editable matches in one history operation and reports skipped cells", async () => {
    const { store, search, data } = make({
      withSearch: true,
      editable: (c) => !(c.rowId === 2 && c.columnId === "b"),
    });

    search?.setQuery("item");

    const result = await search?.replaceAll("Thing");

    expect(result).toMatchObject({ status: "replaced", replaced: 1 });
    expect(result?.skipped).toEqual([cell(2, "b")]);
    expect(
      data()
        .map((row) => row.b)
        .slice(0, 2),
    ).toEqual(["Thing 1", "Item 2"]);
    expect(store.getHistoryState().undoDepth).toBe(1);
    await store.undo();
    expect(data()[0]?.b).toBe("Item 1");
  });

  it("replaces the current match, converts through the column codec and handles no match", async () => {
    const columns: GridColumn<Row, string>[] = [
      {
        id: "a",
        getValue: (row) => row.a,
        clipboardCodec: { parse: (text: string) => Number(text) } as never,
      },
    ];
    const { search, data } = make({ columns, withSearch: true });

    expect((await search?.replaceCurrent("x"))?.status).toBe("no-match");
    search?.setQuery("1", { wholeCell: true });
    search?.next();
    expect((await search?.replaceCurrent("7"))?.status).toBe("replaced");
    expect(data()[0]?.a).toBe(7);
    search?.setQuery("zzz");
    expect((await search?.replaceAll("q"))?.status).toBe("no-match");

    const failing = make({
      withSearch: true,
      validate: () => false,
    });

    failing.search?.setQuery("Item");
    expect(await failing.search?.replaceAll("T")).toMatchObject({
      status: "failed",
      writeStatus: "validation-failed",
    });
  });
});

describe("keyboard ergonomics", () => {
  const base = {
    shiftKey: false,
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    isPrintable: false,
    isComposing: false,
    editorClaimsKey: false,
  };

  it("moves right on Enter with enterDirection and stays with none", async () => {
    for (const [direction, expected] of [
      ["right", "b"],
      ["none", "a"],
    ] as const) {
      const { store } = make();

      store.selectCell(cell(1, "a"));

      const session = store.beginEdit(cell(1, "a"));

      expect(session.status).toBe("started");
      await handleKeyboardInput(store, { ...base, key: "Enter" }, { enterDirection: direction });
      expect(store.getState().activeCell?.columnId).toBe(expected);
    }
  });

  it("reports fill requests only for opt-in bindings", async () => {
    const { store } = make();

    store.selectCell(cell(1, "a"));

    const input = { ...base, key: "d", ctrlKey: true };

    expect((await handleKeyboardInput(store, input)).status).toBe("ignored");
    expect(
      await handleKeyboardInput(store, input, {
        bindings: { "fill-down": [{ key: "d", mod: true }] },
      }),
    ).toEqual({ status: "fill-requested", direction: "down" });
    store.beginEdit(cell(1, "a"));
    expect(
      (
        await handleKeyboardInput(store, input, {
          bindings: { "fill-down": [{ key: "d", mod: true }] },
        })
      ).status,
    ).toBe("noop");
  });
});

describe("commit edit to range", () => {
  it("writes the draft to every cell of the range and ends the session", async () => {
    const { store, data } = make();

    store.setRange(cell(3, "a"), cell(5, "a"));

    const started = store.beginEdit(cell(3, "a"), { initialDraftValue: 42 });

    if (started.status !== "started") throw new Error("expected a session");

    expect((await store.commitEditToRange(started.session.id)).status).toBe("committed");
    expect(data().map((row) => row.a)).toEqual([1, 2, 42, 42, 42]);
    expect(store.getState().editing).toBeNull();
    expect((await store.commitEditToRange("edit-99" as never)).status).toBe("invalid-session");
  });
});
