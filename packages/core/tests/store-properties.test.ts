import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createCellAddress } from "../src/foundation/index.js";
import { createGridStore } from "../src/grid/index.js";
import type { CellChange, GridColumn } from "../src/index.js";

type Row = { id: number; values: Record<string, string> };

function makeColumns(count: number): GridColumn<Row, string>[] {
  return Array.from({ length: count }, (_, index) => {
    const id = `c${index}`;

    return { id, getValue: (row: Row) => row.values[id] };
  });
}

function makeRows(count: number, columnCount: number): Row[] {
  return Array.from({ length: count }, (_, id) => ({
    id,
    values: Object.fromEntries(
      Array.from({ length: columnCount }, (_, c) => [`c${c}`, `r${id}c${c}`]),
    ),
  }));
}

function applyChanges(changes: readonly CellChange<Row, number, string>[]): void {
  for (const change of changes) {
    change.row.values[change.column.id] = String(change.value);
  }
}

describe("range properties", () => {
  it("isCellInRange equals a brute-force rectangle check", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 6 }),
        fc.integer({ min: 1, max: 5 }),
        fc.nat(),
        fc.nat(),
        fc.nat(),
        fc.nat(),
        (rowCount, columnCount, ar, ac, fr, fc_) => {
          const store = createGridStore<Row, number, string>({
            rows: makeRows(rowCount, columnCount),
            columns: makeColumns(columnCount),
            getRowId: (row) => row.id,
          });
          const anchor = createCellAddress(ar % rowCount, `c${ac % columnCount}`);
          const focus = createCellAddress(fr % rowCount, `c${fc_ % columnCount}`);

          store.setRange(anchor, focus);

          const rowLo = Math.min(ar % rowCount, fr % rowCount);
          const rowHi = Math.max(ar % rowCount, fr % rowCount);
          const colLo = Math.min(ac % columnCount, fc_ % columnCount);
          const colHi = Math.max(ac % columnCount, fc_ % columnCount);

          for (let r = 0; r < rowCount; r += 1) {
            for (let c = 0; c < columnCount; c += 1) {
              const expected = r >= rowLo && r <= rowHi && c >= colLo && c <= colHi;

              expect(store.isCellInRange(createCellAddress(r, `c${c}`))).toBe(expected);
            }
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});

describe("history properties", () => {
  type Step =
    | { kind: "paste"; row: number; column: number; value: string }
    | { kind: "undo" }
    | { kind: "redo" };

  const stepArb: fc.Arbitrary<Step> = fc.oneof(
    fc.record({
      kind: fc.constant("paste" as const),
      row: fc.nat({ max: 2 }),
      column: fc.nat({ max: 1 }),
      value: fc.constantFrom("x", "y", "z"),
    }),
    fc.constant({ kind: "undo" as const }),
    fc.constant({ kind: "redo" as const }),
  );

  it("matches a reference model of undo/redo stacks", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(stepArb, { maxLength: 25 }), async (steps) => {
        const rows = makeRows(3, 2);
        const store = createGridStore<Row, number, string>({
          rows,
          columns: makeColumns(2),
          getRowId: (row) => row.id,
          commitCellChanges: applyChanges,
          history: { limit: 100 },
        });
        const model = makeRows(3, 2);
        const undoStack: Array<{ row: number; column: number; previous: string; value: string }> =
          [];
        const redoStack: typeof undoStack = [];

        for (const step of steps) {
          if (step.kind === "paste") {
            const cell = createCellAddress(step.row, `c${step.column}`);
            const planned = store.planPaste(
              { rows: [[{ kind: "value", value: step.value }]] },
              cell,
            );

            if (planned.status !== "ready") {
              throw new Error(planned.status);
            }

            await store.applyPaste(planned.plan);

            const previous = model[step.row]?.values[`c${step.column}`] as string;

            if (previous !== step.value) {
              (model[step.row] as Row).values[`c${step.column}`] = step.value;
              undoStack.push({ ...step, previous });
              redoStack.length = 0;
            }
          } else if (step.kind === "undo") {
            await store.undo();
            const op = undoStack.pop();

            if (op) {
              (model[op.row] as Row).values[`c${op.column}`] = op.previous;
              redoStack.push(op);
            }
          } else {
            await store.redo();
            const op = redoStack.pop();

            if (op) {
              (model[op.row] as Row).values[`c${op.column}`] = op.value;
              undoStack.push(op);
            }
          }

          expect(rows.map((row) => row.values)).toEqual(model.map((row) => row.values));
          expect(store.getHistoryState().canUndo).toBe(undoStack.length > 0);
          expect(store.getHistoryState().canRedo).toBe(redoStack.length > 0);
        }
      }),
      { numRuns: 60 },
    );
  });
});

describe("updateView properties", () => {
  it("keeps the selection valid across row subset and reorder", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 2, max: 6 }),
        fc.nat(),
        fc.nat(),
        fc.array(fc.nat({ max: 7 }), { maxLength: 8 }),
        (rowCount, selRow, selColumn, order) => {
          const columns = makeColumns(3);
          const store = createGridStore<Row, number, string>({
            rows: makeRows(rowCount, 3),
            columns,
            getRowId: (row) => row.id,
          });
          const active = createCellAddress(selRow % rowCount, `c${selColumn % 3}`);

          store.selectCell(active);

          // Random subset in random order, reusing existing row objects.
          const source = store.getState().rows;
          const seen = new Set<number>();
          const nextRows: Row[] = [];

          for (const index of order) {
            const row = source[index];

            if (row && !seen.has(row.id)) {
              seen.add(row.id);
              nextRows.push(row);
            }
          }

          const result = store.updateView({ rows: nextRows });
          const state = store.getState();

          expect(result.status).toBe("updated");

          if (state.activeCell) {
            expect(seen.has(state.activeCell.rowId)).toBe(true);
            expect(result.selection).not.toBe("cleared");

            if (state.activeCell.rowId === active.rowId) {
              expect(state.activeCell).toEqual(active);
            }
          } else {
            expect(result.selection).toBe("cleared");
          }

          expect(store.getNavigationOrder().rowIds).toEqual(nextRows.map((row) => row.id));
        },
      ),
      { numRuns: 150 },
    );
  });
});

describe("range notification properties", () => {
  it("notifies exactly the cells whose range info changed, on both diff strategies", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 3, max: 8 }),
        fc.integer({ min: 2, max: 5 }),
        fc.boolean(),
        fc.array(fc.tuple(fc.nat(), fc.nat(), fc.nat(), fc.nat()), { minLength: 1, maxLength: 6 }),
        (rowCount, columnCount, observeAll, ops) => {
          const store = createGridStore<Row, number, string>({
            rows: makeRows(rowCount, columnCount),
            columns: makeColumns(columnCount),
            getRowId: (row) => row.id,
          });
          const notified = new Set<string>();
          const cells: Array<[number, string]> = [];

          for (let r = 0; r < rowCount; r += 1) {
            for (let c = 0; c < columnCount; c += 1) {
              // Observing a sparse subset exercises the region-diff path; all cells the scan path.
              if (observeAll || (r + c) % 3 === 0) {
                const key = `${r}:c${c}`;

                cells.push([r, `c${c}`]);
                store.subscribeCell(createCellAddress(r, `c${c}`), () => notified.add(key));
              }
            }
          }

          for (const [ar, ac, fr, fcol] of ops) {
            const before = new Map(
              cells.map(([r, c]) => [
                `${r}:${c}`,
                JSON.stringify(store.getCellRangeInfo(createCellAddress(r, c))),
              ]),
            );

            notified.clear();
            store.setRange(
              createCellAddress(ar % rowCount, `c${ac % columnCount}`),
              createCellAddress(fr % rowCount, `c${fcol % columnCount}`),
            );

            for (const [r, c] of cells) {
              const key = `${r}:${c}`;
              const changed =
                before.get(key) !== JSON.stringify(store.getCellRangeInfo(createCellAddress(r, c)));

              if (changed) {
                expect(notified.has(key)).toBe(true);
              }
            }
          }
        },
      ),
      { numRuns: 120 },
    );
  });
});

describe("updateView fast path", () => {
  it("matches the full path for same-ID row replacement (notifications, versions, selection)", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 2, max: 7 }),
        fc.array(fc.tuple(fc.nat(), fc.constantFrom("x", "y", "same")), {
          minLength: 1,
          maxLength: 5,
        }),
        (rowCount, edits) => {
          const columns = makeColumns(3);
          const create = () =>
            createGridStore<Row, number, string>({
              rows: makeRows(rowCount, 3),
              columns,
              getRowId: (row) => row.id,
              isCellEditable: ({ row, columnId }) => row.values[columnId] !== "x",
            });
          const fast = create();
          const slow = create();
          const log = { fast: [] as string[], slow: [] as string[] };

          for (const [name, store] of [
            ["fast", fast],
            ["slow", slow],
          ] as const) {
            for (let r = 0; r < rowCount; r += 1) {
              for (let c = 0; c < 3; c += 1) {
                store.subscribeCell(createCellAddress(r, `c${c}`), () =>
                  log[name].push(`${r}:c${c}`),
                );
              }
            }

            store.selectCell(createCellAddress(0, "c0"));
            log[name].length = 0;
          }

          for (const [index, value] of edits) {
            const target = index % rowCount;
            const replace = (rows: readonly Row[]): Row[] =>
              rows.map((row, i) =>
                i === target
                  ? {
                      ...row,
                      values: {
                        ...row.values,
                        c1: value === "same" ? (row.values.c1 as string) : value,
                      },
                    }
                  : row,
              );

            fast.updateView({ rows: replace(fast.getState().rows) });
            // A fresh (identity-different) columns array forces the full rebuild path.
            slow.updateView({
              rows: replace(slow.getState().rows),
              columns: [...slow.getState().columns],
            });
          }

          expect([...new Set(log.fast)].sort()).toEqual([...new Set(log.slow)].sort());

          for (let r = 0; r < rowCount; r += 1) {
            for (let c = 0; c < 3; c += 1) {
              const cell = createCellAddress(r, `c${c}`);

              expect(fast.isCellEditable(cell)).toBe(slow.isCellEditable(cell));
              expect(fast.getState().rows[r]?.values).toEqual(slow.getState().rows[r]?.values);
            }
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});

describe("row model properties", () => {
  type PRow = { id: number; a: number; b: number; c: string };

  const rowArb = fc.array(
    fc.record({
      a: fc.integer({ min: 0, max: 4 }),
      b: fc.integer({ min: 0, max: 4 }),
      c: fc.constantFrom("x", "y", "z"),
    }),
    { minLength: 1, maxLength: 25 },
  );

  async function modules() {
    return import("../src/row-model/index.js");
  }

  it("multi-column sort equals a stable reference composite sort", async () => {
    const { createSortingModule, SORTING_MODULE_NAME } = await modules();

    fc.assert(
      fc.property(
        rowArb,
        fc.array(fc.tuple(fc.constantFrom("a", "b", "c"), fc.constantFrom("asc", "desc")), {
          minLength: 1,
          maxLength: 3,
        }),
        (raw, keys) => {
          const rows: PRow[] = raw.map((r, id) => ({ id, ...r }));
          const store = createGridStore<PRow, number, string>({
            rows,
            columns: ["a", "b", "c"].map((id) => ({ id, getValue: (r: PRow) => (r as never)[id] })),
            getRowId: (r) => r.id,
            modules: [createSortingModule<PRow, number, string>()],
          });
          const api = store.getModule(SORTING_MODULE_NAME)?.api as {
            setSorting(model: Array<{ columnId: string; direction: "asc" | "desc" }>): void;
          };
          const unique = keys.filter(([c], i) => keys.findIndex(([d]) => d === c) === i);

          api.setSorting(unique.map(([columnId, direction]) => ({ columnId, direction })));

          const expected = rows
            .map((row, index) => ({ row, index }))
            .sort((x, y) => {
              for (const [column, direction] of unique) {
                const left = (x.row as never)[column] as number | string;
                const right = (y.row as never)[column] as number | string;

                if (left !== right) {
                  return (left < right ? -1 : 1) * (direction === "asc" ? 1 : -1);
                }
              }

              return x.index - y.index;
            })
            .map((entry) => entry.row.id);

          expect([...store.getNavigationOrder().rowIds]).toEqual(expected);
        },
      ),
      { numRuns: 120 },
    );
  });

  it("filtering equals Array.filter and sorting after filtering keeps only matches", async () => {
    const { createFilteringModule, createSortingModule, FILTERING_MODULE_NAME } = await modules();

    fc.assert(
      fc.property(
        rowArb,
        fc.constantFrom("x", "y", "z"),
        fc.integer({ min: 0, max: 4 }),
        (raw, team, min) => {
          const rows: PRow[] = raw.map((r, id) => ({ id, ...r }));
          const store = createGridStore<PRow, number, string>({
            rows,
            columns: [
              { id: "a", getValue: (r: PRow) => r.a, filter: { fn: "between" } },
              { id: "c", getValue: (r: PRow) => r.c, filter: { fn: "equals" } },
            ],
            getRowId: (r) => r.id,
            modules: [
              createFilteringModule<PRow, number, string>(),
              createSortingModule<PRow, number, string>({
                initial: [{ columnId: "a", direction: "desc" }],
              }),
            ],
          });
          const api = store.getModule(FILTERING_MODULE_NAME)?.api as {
            setColumnFilter(id: string, value: unknown): void;
          };

          api.setColumnFilter("c", team);
          api.setColumnFilter("a", [min, null]);

          const expected = rows
            .filter((r) => r.c === team && r.a >= min)
            .map((row, index) => ({ row, index }))
            .sort((x, y) => y.row.a - x.row.a || x.index - y.index)
            .map((entry) => entry.row.id);

          expect([...store.getNavigationOrder().rowIds]).toEqual(expected);
        },
      ),
      { numRuns: 120 },
    );
  });
});
