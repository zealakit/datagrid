import { expect, test, type Page } from "@playwright/test";

type BenchMetrics = {
  readonly totalCellRenders: number;
  readonly cellRenders: Record<string, number>;
};

type BenchOperation = BenchMetrics & {
  readonly ms: number;
};

type BenchApi = {
  readonly rowCount: number;
  readonly virtual: boolean;
  readonly mountedCells: number;
  readonly initialRenderMs: number;
  readonly history: {
    readonly canUndo: boolean;
    readonly canRedo: boolean;
    readonly undoDepth: number;
    readonly redoDepth: number;
  };
  resetMetrics(): void;
  getMetrics(): BenchMetrics;
  updateCell(): Promise<BenchOperation>;
  selectCell(rowIndex: number): Promise<BenchOperation>;
  setRange(fromRow: number, toRow: number): Promise<BenchOperation>;
  clearRange(): Promise<BenchOperation>;
  beginEdit(): Promise<BenchOperation>;
  commitEditing(): Promise<BenchOperation>;
  undo(): Promise<BenchOperation>;
  redo(): Promise<BenchOperation>;
  setWindowStart(start: number): Promise<BenchOperation>;
};

type BenchWindow = Window & { __bench?: BenchApi };

type Scenario = {
  readonly rows: number;
  readonly virtual: boolean;
};

type Summary = {
  readonly samples: number;
  readonly medianMs: number;
  readonly p95Ms: number;
  readonly medianCellRenders: number;
  readonly targetRenders?: number;
  readonly unrelatedRenders?: number;
};

const scenarios: readonly Scenario[] = [
  { rows: 100, virtual: false },
  { rows: 1_000, virtual: false },
  { rows: 10_000, virtual: true },
  { rows: 1_000, virtual: true },
];

function median(values: readonly number[]): number {
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

function p95(values: readonly number[]): number {
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.floor(sorted.length * 0.95)] ?? 0;
}

function summarize(
  samples: readonly BenchOperation[],
  keys?: { readonly target: string; readonly unrelated: string },
): Summary {
  return {
    samples: samples.length,
    medianMs: Number(median(samples.map((sample) => sample.ms)).toFixed(2)),
    p95Ms: Number(p95(samples.map((sample) => sample.ms)).toFixed(2)),
    medianCellRenders: Number(median(samples.map((sample) => sample.totalCellRenders)).toFixed(1)),
    ...(keys
      ? {
          targetRenders: median(samples.map((sample) => sample.cellRenders[keys.target] ?? 0)),
          unrelatedRenders: median(
            samples.map((sample) => sample.cellRenders[keys.unrelated] ?? 0),
          ),
        }
      : {}),
  };
}

async function reset(page: Page): Promise<void> {
  await page.evaluate(() => (window as BenchWindow).__bench?.resetMetrics());
}

test("React rendering benchmark", async ({ page }) => {
  test.setTimeout(180_000);

  for (const scenario of scenarios) {
    await page.goto(`/benchmark.html?rows=${scenario.rows}&virtual=${scenario.virtual ? 1 : 0}`);
    await page.waitForFunction(() => Boolean((window as BenchWindow).__bench));

    const initial = await page.evaluate(() => {
      const bench = (window as BenchWindow).__bench;
      const metrics = bench?.getMetrics();

      return {
        rowCount: bench?.rowCount,
        virtual: bench?.virtual,
        mountedCells: bench?.mountedCells,
        initialRenderMs: bench?.initialRenderMs,
        totalCellRenders: metrics?.totalCellRenders,
      };
    });

    // Warm the edit/commit path once so the first JIT path is not reported as
    // a steady-state sample.
    await reset(page);
    await page.evaluate(() => (window as BenchWindow).__bench!.updateCell());

    const updates: BenchOperation[] = [];
    for (let index = 0; index < 3; index += 1) {
      await reset(page);
      updates.push(await page.evaluate(() => (window as BenchWindow).__bench!.updateCell()));
    }
    const updateHistory = await page.evaluate(() => (window as BenchWindow).__bench!.history);

    const selections: BenchOperation[] = [];
    for (let index = 0; index < 3; index += 1) {
      await reset(page);
      selections.push(
        await page.evaluate((row) => (window as BenchWindow).__bench!.selectCell(row), index % 2),
      );
    }

    const ranges: BenchOperation[] = [];
    for (let index = 0; index < 3; index += 1) {
      await reset(page);
      ranges.push(await page.evaluate(() => (window as BenchWindow).__bench!.setRange(0, 50)));
      await page.evaluate(() => (window as BenchWindow).__bench!.clearRange());
    }

    const editsStart: BenchOperation[] = [];
    const editsCommit: BenchOperation[] = [];
    for (let index = 0; index < 3; index += 1) {
      await reset(page);
      editsStart.push(await page.evaluate(() => (window as BenchWindow).__bench!.beginEdit()));
      await reset(page);
      editsCommit.push(await page.evaluate(() => (window as BenchWindow).__bench!.commitEditing()));
    }

    await reset(page);
    const undo = await page.evaluate(() => (window as BenchWindow).__bench!.undo());
    const undoHistory = await page.evaluate(() => (window as BenchWindow).__bench!.history);
    await reset(page);
    const redo = await page.evaluate(() => (window as BenchWindow).__bench!.redo());

    const virtualization: BenchOperation[] = [];
    if (scenario.virtual) {
      for (const start of [500, 0]) {
        await reset(page);
        virtualization.push(
          await page.evaluate(
            (nextStart) => (window as BenchWindow).__bench!.setWindowStart(nextStart),
            start,
          ),
        );
      }
    }

    const report = {
      scenario,
      initial,
      update: summarize(updates, {
        target: "1/name",
        unrelated: "2/name",
      }),
      updateHistory,
      selection: summarize(selections),
      range: summarize(ranges),
      editStart: summarize(editsStart),
      editCommit: summarize(editsCommit),
      undo: {
        ...summarize([undo]),
        history: undoHistory,
      },
      redo: summarize([redo]),
      virtualization: summarize(virtualization),
    };

    console.log(JSON.stringify(report));

    expect(initial.rowCount).toBe(scenario.rows);
    expect(initial.mountedCells).toBeGreaterThan(0);
    expect(report.update.targetRenders).toBeGreaterThan(0);
    expect(report.update.unrelatedRenders).toBe(0);
    expect(report.update.medianCellRenders).toBeLessThan(
      initial.mountedCells ?? Number.POSITIVE_INFINITY,
    );
  }
});
