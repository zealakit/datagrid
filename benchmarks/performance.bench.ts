import { performance } from "node:perf_hooks";
import { describe, it } from "vitest";
import {
  createGridStore,
  parseClipboardText,
  type GridColumn,
  type GridStore,
} from "../packages/core/src/index";
import {
  FILTERING_MODULE_NAME,
  SORTING_MODULE_NAME,
  GROUPING_MODULE_NAME,
  createFilteringModule,
  createGroupingModule,
  createSortingModule,
} from "../packages/core/src/row-model/index";
import type { FilteringApi, GroupingApi, SortingApi } from "../packages/core/src/row-model/index";

/**
 * Plan 04 scenarios (B1-B6, B9). Timing is reported, not gated. Run with `pnpm bench:core`.
 * Baselines live in `benchmarks/performance-*.log`.
 */

type Row = Record<string, unknown> & { id: number };

type Sample = {
  readonly name: string;
  readonly iterations: number;
  readonly medianMs: number;
  readonly p95Ms: number;
};

function makeColumns(count: number): GridColumn<Row, string>[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `c${index}`,
    getValue: (row: Row) => row[`c${index}`],
  }));
}

function makeRows(count: number, columnCount: number): Row[] {
  return Array.from({ length: count }, (_, index) => {
    const row: Row = { id: index + 1 };

    for (let column = 0; column < columnCount; column += 1) {
      row[`c${column}`] = `r${index + 1}c${column}`;
    }

    return row;
  });
}

function makeStore(
  rows: Row[],
  columns: GridColumn<Row, string>[],
): GridStore<Row, number, string> {
  return createGridStore<Row, number, string>({
    rows,
    columns,
    getRowId: (row) => row.id,
    commitCellChanges: (changes) => {
      for (const change of changes) {
        change.row[String(change.column.id)] = change.value;
      }
    },
    history: { enabled: false },
  });
}

async function measure(
  name: string,
  iterations: number,
  operation: () => void | Promise<void>,
  warmup = Math.min(3, iterations),
): Promise<Sample> {
  for (let index = 0; index < warmup; index += 1) {
    await operation();
  }

  const samples: number[] = [];

  for (let index = 0; index < iterations; index += 1) {
    const start = performance.now();
    await operation();
    samples.push(performance.now() - start);
  }

  samples.sort((a, b) => a - b);

  return {
    name,
    iterations,
    medianMs: Number((samples[Math.floor(samples.length / 2)] ?? 0).toFixed(4)),
    p95Ms: Number((samples[Math.floor(samples.length * 0.95)] ?? 0).toFixed(4)),
  };
}

function heapMb(): number {
  globalThis.gc?.();

  return Number((process.memoryUsage().heapUsed / 1024 / 1024).toFixed(1));
}

describe("plan 04 performance scenarios", () => {
  it("measures B1-B6 and B9", { timeout: 300_000 }, async () => {
    const samples: Sample[] = [];

    // B1: Shift+Arrow-style range extension with N observed cells (rows × 1 column observed).
    for (const observed of [1_000, 5_000, 20_000]) {
      const columns = makeColumns(10);
      const store = makeStore(makeRows(observed, 10), columns);

      for (let rowId = 1; rowId <= observed; rowId += 1) {
        store.subscribeCell({ rowId, columnId: "c0" }, () => undefined);
      }

      store.setRange({ rowId: 1, columnId: "c0" }, { rowId: 2, columnId: "c0" });

      let focus = 2;
      let direction = 1;

      samples.push(
        await measure(`B1 range extend by one row, ${observed} observed cells`, 200, () => {
          focus += direction;

          if (focus >= observed || focus <= 2) {
            direction = -direction;
          }

          store.extendRange({ rowId: focus, columnId: "c0" });
        }),
      );
    }

    // B2: replace ONE row with an immutable update.
    for (const count of [10_000, 100_000]) {
      const columns = makeColumns(20);
      let current = makeRows(count, 20);
      const store = makeStore(current, columns);
      const middle = Math.floor(count / 2);
      let toggle = false;

      samples.push(
        await measure(`B2 updateView replacing one row, ${count} rows × 20 cols`, 15, () => {
          toggle = !toggle;
          const next = current.slice();

          next[middle] = { ...(current[middle] as Row), c0: toggle ? "x" : "y" };
          current = next;
          store.updateView({ rows: next });
        }),
      );
    }

    // B3: reorder only.
    {
      const columns = makeColumns(10);
      const base = makeRows(100_000, 10);
      const reversed = [...base].reverse();
      const store = makeStore(base, columns);
      let toggle = false;

      samples.push(
        await measure("B3 updateView reorder, 100k rows", 10, () => {
          toggle = !toggle;
          store.updateView({ rows: toggle ? reversed : base });
        }),
      );
    }

    // B4: paste 100 × 100 with sync and async validators.
    {
      const columns = makeColumns(100);
      const rows = makeRows(100, 100);
      const data = {
        rows: Array.from({ length: 100 }, (_, r) =>
          Array.from({ length: 100 }, (_, c) => ({ kind: "value" as const, value: `p${r}-${c}` })),
        ),
      };

      for (const mode of ["sync", "async"] as const) {
        const store = createGridStore<Row, number, string>({
          rows,
          columns,
          getRowId: (row) => row.id,
          commitCellChanges: (changes) => {
            for (const change of changes) {
              change.row[String(change.column.id)] = change.value;
            }
          },
          validateCellChange:
            mode === "sync"
              ? () => ({ valid: true })
              : async () => {
                  await Promise.resolve();

                  return { valid: true };
                },
          history: { enabled: false },
        });

        store.selectCell({ rowId: 1, columnId: "c0" });

        samples.push(
          await measure(`B4 paste 100×100 (${mode} validator)`, 5, async () => {
            const plan = store.planPaste(data);

            if (plan.status === "ready") {
              await store.applyPaste(plan.plan);
            }
          }),
        );
      }
    }

    // B5: copy selectAll.
    for (const [rowCount, columnCount] of [
      [10_000, 10],
      [100_000, 10],
    ] as const) {
      const store = makeStore(makeRows(rowCount, columnCount), makeColumns(columnCount));

      store.selectCell({ rowId: 1, columnId: "c0" });
      store.selectAll();

      samples.push(
        await measure(`B5 copy selectAll, ${rowCount * columnCount} cells`, 3, () => {
          store.copySelection({ maxCells: Number.POSITIVE_INFINITY });
        }),
      );
    }

    // B6: parse a ~5 MB TSV (limit-sized text of short cells).
    {
      // Just under the 100k-cell limit with long cells, so the parser does the full 5 MB of work.
      const cell = "x".repeat(48);
      const line = `${Array.from({ length: 10 }, () => cell).join("\t")}\n`;
      const text = line.repeat(9_900);

      samples.push(
        await measure("B6 parse ~5 MB TSV (strict)", 3, () => {
          parseClipboardText(text);
        }),
      );
      samples.push(
        await measure("B6 parse ~5 MB TSV (lenient)", 3, () => {
          parseClipboardText(text, { mode: "lenient" });
        }),
      );
    }

    // B10 / B11: sorting and filtering 100k rows; editing an unsorted column must not re-sort.
    {
      const columns = makeColumns(10);
      const rows = makeRows(100_000, 10);
      const store = createGridStore<Row, number, string>({
        rows,
        columns,
        getRowId: (row) => row.id,
        modules: [
          createSortingModule<Row, number, string>(),
          createFilteringModule<Row, number, string>(),
        ],
        commitEdit: (context) => {
          context.row[String(context.column.id)] = context.value;
        },
      });
      const sorting = store.getModule(SORTING_MODULE_NAME)?.api as SortingApi<string>;
      const filters = store.getModule(FILTERING_MODULE_NAME)?.api as FilteringApi<string>;
      let direction: "asc" | "desc" = "asc";

      samples.push(
        await measure("B10 sort 100k rows (text column)", 5, () => {
          direction = direction === "asc" ? "desc" : "asc";
          sorting.setSorting([{ columnId: "c0", direction }]);
        }),
      );

      let needle = false;

      samples.push(
        await measure("B10 filter 100k rows (includesText)", 5, () => {
          needle = !needle;
          filters.setColumnFilter("c1", needle ? "r5" : "r6");
        }),
      );

      filters.clearFilters();
      sorting.setSorting([{ columnId: "c0", direction: "asc" }]);

      let value = 0;

      samples.push(
        await measure("B11 edit unsorted column with sort active (100k rows)", 20, async () => {
          const started = store.beginEdit({ rowId: 50_000, columnId: "c5" });

          if (started.status !== "started") {
            throw new Error("edit failed");
          }

          value += 1;
          store.updateDraft(started.session.id, `v${value}`);
          await store.commitEdit(started.session.id);
        }),
      );

      samples.push(
        await measure("B11 edit the sorted column (100k rows, re-sorts)", 5, async () => {
          const started = store.beginEdit({ rowId: 50_000, columnId: "c0" });

          if (started.status !== "started") {
            throw new Error("edit failed");
          }

          value += 1;
          store.updateDraft(started.session.id, `w${value}`);
          await store.commitEdit(started.session.id);
        }),
      );
    }

    // B12 / B13: group 100k rows by two columns; editing one cell only recomputes ancestor aggregates.
    {
      type Sale = { id: number; region: string; city: string; amount: number };

      const sales: Sale[] = Array.from({ length: 100_000 }, (_, index) => ({
        id: index + 1,
        region: `r${index % 10}`,
        city: `c${index % 200}`,
        amount: index % 100,
      }));
      const groupStore = createGridStore<Sale, number, string>({
        rows: sales,
        columns: [
          { id: "region", getValue: (row) => row.region },
          { id: "city", getValue: (row) => row.city },
          { id: "amount", getValue: (row) => row.amount, aggregate: "sum" },
        ],
        getRowId: (row) => row.id,
        modules: [
          createGroupingModule<Sale, number, string>({ initial: ["region", "city"], footer: true }),
        ],
        commitEdit: (context) => {
          (context.row as Record<string, unknown>)[context.column.id] = context.value;
        },
      });
      const groupApi = groupStore.getModule(GROUPING_MODULE_NAME)?.api as GroupingApi<
        number,
        string
      >;
      let expandedAll = false;

      samples.push(
        await measure("B12 group 100k rows by 2 columns (toggle expand all)", 5, () => {
          expandedAll = !expandedAll;

          if (expandedAll) {
            groupApi.expandAll();
          } else {
            groupApi.collapseAll();
          }
        }),
      );

      groupApi.expandAll();

      let amount = 1_000;

      samples.push(
        await measure("B13 edit one data cell (grouped, 100k rows, expanded)", 20, async () => {
          const started = groupStore.beginEdit({ rowId: 7, columnId: "amount" });

          if (started.status !== "started") {
            throw new Error("edit failed");
          }

          amount += 1;
          groupStore.updateDraft(started.session.id, amount);
          await groupStore.commitEdit(started.session.id);
        }),
      );
    }

    // B9: heap after create + 10 updates on 100k rows (run with --expose-gc for stable numbers).
    {
      const before = heapMb();
      const columns = makeColumns(10);
      let current = makeRows(100_000, 10);
      const store = makeStore(current, columns);

      for (let update = 0; update < 10; update += 1) {
        const next = current.slice();

        next[update] = { ...(current[update] as Row), c0: `u${update}` };
        current = next;
        store.updateView({ rows: next });
      }

      console.log(`B9 heap MB before=${before} after=${heapMb()}`);
    }

    console.table(samples);
  });
});
