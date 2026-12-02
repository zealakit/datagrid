import { performance } from "node:perf_hooks";
import os from "node:os";
import { describe, it } from "vitest";
import {
  createGridStore,
  handleKeyboardInput,
  parseClipboardText,
  serializeClipboardData,
  type CellAddress,
  type GridColumn,
  type GridStore,
  type KeyboardInput,
} from "../packages/core/src/index";

type Row = Record<string, unknown> & { id: number };

type Sample = {
  readonly name: string;
  readonly iterations: number;
  readonly medianMs: number;
  readonly p95Ms: number;
  readonly meanMs: number;
};

const ROW_COUNT = 10_000;
const COLUMN_COUNT = 10;
const LARGE_PASTE_ROWS = 100;
const LARGE_PASTE_COLUMNS = 10;

function createRows(count: number): Row[] {
  return Array.from({ length: count }, (_, index) => {
    const row: Row = { id: index + 1 };

    for (let column = 0; column < COLUMN_COUNT; column += 1) {
      row[`c${column}`] = `r${index + 1}c${column}`;
    }

    return row;
  });
}

const rows = createRows(ROW_COUNT);
const columns: readonly GridColumn<Row, string>[] = Array.from(
  { length: COLUMN_COUNT },
  (_, index) => ({
    id: `c${index}`,
    getValue: (row: Row) => row[`c${index}`],
  }),
);

const firstCell: CellAddress<number, string> = {
  rowId: 1,
  columnId: "c0",
};
const lastCell: CellAddress<number, string> = {
  rowId: ROW_COUNT,
  columnId: `c${COLUMN_COUNT - 1}`,
};

function createStore(
  options: {
    readonly history?: { enabled?: boolean; limit?: number };
    readonly validate?: (
      change: Parameters<
        NonNullable<
          Parameters<typeof createGridStore<Row, number, string>>[0]["validateCellChange"]
        >
      >[0],
    ) => { valid: true } | { valid: false; error: unknown };
  } = {},
): GridStore<Row, number, string> {
  return createGridStore<Row, number, string>({
    rows,
    columns,
    getRowId: (row) => row.id,
    commitEdit: (context) => {
      context.row[String(context.column.id)] = context.value;
    },
    commitCellChanges: (changes) => {
      for (const change of changes) {
        change.row[String(change.column.id)] = change.value;
      }
    },
    ...(options.history ? { history: options.history } : {}),
    ...(options.validate ? { validateCellChange: options.validate } : {}),
  });
}

function keyInput(key: string, overrides: Partial<KeyboardInput> = {}): KeyboardInput {
  return {
    key,
    shiftKey: false,
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    isPrintable: false,
    isComposing: false,
    editorClaimsKey: false,
    ...overrides,
  };
}

async function measure(
  name: string,
  iterations: number,
  operation: () => void | Promise<void>,
  warmup = Math.min(10, iterations),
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

  samples.sort((left, right) => left - right);
  const median = samples[Math.floor(samples.length / 2)] ?? 0;
  const p95 = samples[Math.floor(samples.length * 0.95)] ?? median;
  const mean = samples.reduce((total, sample) => total + sample, 0) / samples.length;

  return {
    name,
    iterations,
    medianMs: Number(median.toFixed(4)),
    p95Ms: Number(p95.toFixed(4)),
    meanMs: Number(mean.toFixed(4)),
  };
}

function format(samples: readonly Sample[]): void {
  console.table(samples);
}

describe("core performance baseline", () => {
  it("measures store, editing, navigation, range, clipboard, and history", async () => {
    const samples: Sample[] = [];

    samples.push(
      await measure("create store (10k rows × 10 cols)", 20, () => {
        const store = createStore({ history: { enabled: false } });
        store.dispose();
      }),
    );

    const store = createStore({ history: { enabled: false } });
    store.selectCell(firstCell);

    samples.push(
      await measure("read state + selection + range", 50_000, () => {
        store.getState();
        store.getSelectionState();
        store.getRange();
      }),
    );

    let activeRow = 1;

    samples.push(
      await measure("active/selected cell update", 2_000, () => {
        activeRow = activeRow === ROW_COUNT ? 1 : activeRow + 1;
        store.selectCell({ rowId: activeRow, columnId: "c0" });
      }),
    );

    samples.push(
      await measure("subscribe/unsubscribe 10k cells", 10, () => {
        const cleanups = [] as Array<() => void>;

        for (let rowIndex = 1; rowIndex <= ROW_COUNT; rowIndex += 1) {
          cleanups.push(store.subscribeCell({ rowId: rowIndex, columnId: "c0" }, () => undefined));
        }

        for (const cleanup of cleanups) {
          cleanup();
        }
      }),
    );

    const manySubscriberStore = createStore({ history: { enabled: false } });
    const cleanups: Array<() => void> = [];

    for (let rowIndex = 1; rowIndex <= ROW_COUNT; rowIndex += 1) {
      cleanups.push(
        manySubscriberStore.subscribeCell({ rowId: rowIndex, columnId: "c0" }, () => undefined),
      );
    }

    let editValue = "a";

    samples.push(
      await measure("edit commit with 10k cell subscribers", 100, async () => {
        const started = manySubscriberStore.beginEdit(firstCell);

        if (started.status !== "started") {
          throw new Error("edit start failed");
        }

        editValue = editValue === "a" ? "b" : "a";
        manySubscriberStore.updateDraft(started.session.id, editValue);
        await manySubscriberStore.commitEdit(started.session.id);
      }),
    );

    samples.push(
      await measure("start edit + draft + cancel", 2_000, () => {
        const started = store.beginEdit(firstCell);

        if (started.status !== "started") {
          throw new Error("edit start failed");
        }

        store.updateDraft(started.session.id, "draft");
        store.cancelEdit(started.session.id);
      }),
    );

    samples.push(
      await measure("arrow navigation (10k rows)", 5_000, () => {
        void handleKeyboardInput(store, keyInput("ArrowDown"));
      }),
    );

    samples.push(
      await measure("Tab navigation (10 columns)", 5_000, () => {
        void handleKeyboardInput(store, keyInput("Tab"));
      }),
    );

    samples.push(
      await measure("Home/End navigation (10k rows)", 5_000, async () => {
        await handleKeyboardInput(store, keyInput("End"));
        await handleKeyboardInput(store, keyInput("Home"));
      }),
    );

    samples.push(
      await measure("set/clear full range (no subscribers)", 100, () => {
        store.setRange(firstCell, lastCell);
        store.clearRange();
      }),
    );

    samples.push(
      await measure("query membership (1M)", 1, () => {
        store.setRange(firstCell, lastCell);

        for (let index = 0; index < 1_000_000; index += 1) {
          store.isCellInRange({
            rowId: (index % ROW_COUNT) + 1,
            columnId: "c0",
          });
        }
      }),
    );

    const observedStore = createStore({ history: { enabled: false } });
    const observedCleanups: Array<() => void> = [];

    for (let rowIndex = 1; rowIndex <= ROW_COUNT; rowIndex += 1) {
      observedCleanups.push(
        observedStore.subscribeCell({ rowId: rowIndex, columnId: "c0" }, () => undefined),
      );
    }

    samples.push(
      await measure(
        "full range with 10k observed cells",
        3,
        () => {
          observedStore.setRange(firstCell, lastCell);
          observedStore.clearRange();
        },
        1,
      ),
    );

    const clipboardRows = Array.from({ length: LARGE_PASTE_ROWS }, (_, rowIndex) =>
      Array.from({ length: LARGE_PASTE_COLUMNS }, (_, columnIndex) => ({
        kind: "value" as const,
        value: `r${rowIndex + 1}c${columnIndex}`,
      })),
    );
    const clipboardData = { rows: clipboardRows };

    samples.push(
      await measure("serialize large TSV (100×10)", 500, () => {
        serializeClipboardData(clipboardData);
      }),
    );

    const largeTsv = serializeClipboardData(clipboardData);

    samples.push(
      await measure("parse large TSV (100×10)", 500, () => {
        parseClipboardText(largeTsv);
      }),
    );

    const clipboardStore = createStore({ history: { enabled: false } });
    clipboardStore.setRange(
      { rowId: 1, columnId: "c0" },
      { rowId: LARGE_PASTE_ROWS, columnId: `c${LARGE_PASTE_COLUMNS - 1}` },
    );

    samples.push(
      await measure("copy payload (100×10)", 200, () => {
        clipboardStore.copySelection();
      }),
    );

    clipboardStore.selectCell(firstCell);

    samples.push(
      await measure("plan paste (100×10)", 200, () => {
        clipboardStore.planPaste(clipboardData);
      }),
    );

    const pasteStore = createStore({ history: { enabled: false } });
    pasteStore.selectCell(firstCell);

    samples.push(
      await measure("apply paste (100×10)", 20, async () => {
        const plan = pasteStore.planPaste(clipboardData);

        if (plan.status === "ready") {
          await pasteStore.applyPaste(plan.plan);
        }
      }),
    );

    const historyStore = createStore({ history: { limit: 25 } });
    historyStore.selectCell(firstCell);

    samples.push(
      await measure("paste + undo + redo (20×10)", 10, async () => {
        const data = {
          rows: clipboardRows.slice(0, 20).map((row) => row.slice(0, 10)),
        };
        const plan = historyStore.planPaste(data);

        if (plan.status !== "ready") {
          throw new Error("paste plan failed");
        }

        await historyStore.applyPaste(plan.plan);
        await historyStore.undo();
        await historyStore.redo();
      }),
    );

    const viewStore = createStore({ history: { enabled: false } });
    viewStore.selectCell(firstCell);
    const reorderedRows = [...rows].reverse();
    const viewRowsA = createRows(ROW_COUNT);
    const viewRowsB = createRows(ROW_COUNT);
    const addedRows = [
      ...rows,
      {
        id: ROW_COUNT + 1,
        ...Object.fromEntries(columns.map((_, index) => [`c${index}`, "extra"])),
      } as Row,
    ];
    const columnsA = [...columns];
    const columnsB = columns.map((column) => ({ ...column }));
    let viewToggle = false;

    samples.push(
      await measure("update 10k rows (new objects, same values)", 20, () => {
        viewToggle = !viewToggle;
        viewStore.updateView({ rows: viewToggle ? viewRowsA : viewRowsB });
      }),
    );

    samples.push(
      await measure("reorder 10k rows", 20, () => {
        viewToggle = !viewToggle;
        viewStore.updateView({ rows: viewToggle ? rows : reorderedRows });
      }),
    );

    samples.push(
      await measure("add/remove rows around 10k", 20, () => {
        viewToggle = !viewToggle;
        viewStore.updateView({ rows: viewToggle ? addedRows : rows });
      }),
    );

    samples.push(
      await measure("update 10 columns", 20, () => {
        viewToggle = !viewToggle;
        viewStore.updateView({ columns: viewToggle ? columnsA : columnsB });
      }),
    );

    samples.push(
      await measure("update rows + columns together", 20, () => {
        viewToggle = !viewToggle;
        viewStore.updateView({
          rows: viewToggle ? viewRowsA : viewRowsB,
          columns: viewToggle ? columnsA : columnsB,
        });
      }),
    );

    viewStore.selectCell(firstCell);

    samples.push(
      await measure("update 10k rows with selection preserved", 20, () => {
        viewToggle = !viewToggle;
        viewStore.updateView({ rows: viewToggle ? viewRowsA : viewRowsB });
      }),
    );

    const notificationStore = createStore({ history: { enabled: false } });
    const notificationCleanups: Array<() => void> = [];

    for (let rowIndex = 1; rowIndex <= ROW_COUNT; rowIndex += 1) {
      notificationCleanups.push(
        notificationStore.subscribeCell({ rowId: rowIndex, columnId: "c0" }, () => undefined),
      );
    }

    const notificationRowsA = createRows(ROW_COUNT);
    const notificationRowsB = notificationRowsA.map((row) => ({ ...row, c0: "changed" }));
    let notificationToggle = false;

    samples.push(
      await measure("view update with 10k changed-cell notifications", 5, () => {
        notificationToggle = !notificationToggle;
        notificationStore.updateView({
          rows: notificationToggle ? notificationRowsA : notificationRowsB,
        });
      }),
    );

    for (const cleanup of notificationCleanups) {
      cleanup();
    }

    for (const cleanup of cleanups) {
      cleanup();
    }

    for (const cleanup of observedCleanups) {
      cleanup();
    }

    console.log(
      JSON.stringify(
        {
          environment: {
            runtime: `Node ${process.version}`,
            platform: `${os.platform()} ${os.arch()}`,
            cpu: os.cpus()[0]?.model ?? "unknown",
            memoryBytes: os.totalmem(),
            rows: ROW_COUNT,
            columns: COLUMN_COUNT,
          },
          samples,
        },
        null,
        2,
      ),
    );
    format(samples);

    store.dispose();
    manySubscriberStore.dispose();
    observedStore.dispose();
    clipboardStore.dispose();
    pasteStore.dispose();
    historyStore.dispose();
    viewStore.dispose();
    notificationStore.dispose();
  }, 120_000);
});
