# Performance benchmarks

- **Status:** Phase 11 baseline and targeted optimizations
- **Methodology:** this document
- **Design rationale:** [`packages/core/README.md`](https://github.com/zealakit/datagrid/blob/main/packages/core/README.md) (per-cell data versions)

## Environment

Measured on:

- macOS on Apple M1 Pro (10-core CPU, 16 GB memory)
- Node.js **v26.5.1**
- pnpm **12.14.0**
- Chromium from Playwright **1.65.0**
- React **19.3.1**
- Vite dev server (React development mode, no StrictMode in the benchmark entry)

This is a local development benchmark, not a production build or a CI performance gate.

## Commands

```bash
# Install Chromium once if needed. The configs automatically use
# .playwright-browsers when it exists; otherwise Playwright's default cache is used.
PLAYWRIGHT_BROWSERS_PATH="$PWD/.playwright-browsers" pnpm exec playwright install chromium

pnpm bench:core
pnpm bench:react
```

Core results are printed as JSON plus a table. React results are printed as one JSON line per
scenario. Raw logs from this phase are kept beside this file:

- `core-baseline.log` — before the notification dedupe optimization
- `core-after-dedupe.log` — after the dedupe optimization
- `core-final.log` — final Core run
- `react-baseline.log` — early React harness run
- `react-final.log` — final repeated React run

## Dataset generation

Core:

- 10,000 rows × 10 columns for store, selection, navigation, range, and large-subscriber
  cases.
- 100 rows × 10 columns for a 100×10 clipboard payload.
- Synthetic values are deterministic strings/numbers generated at process start.
- 10,000 cell subscribers are registered for the large-subscriber and full-range cases.
- History is disabled except in the history case.

React:

- Query parameters select 100, 1,000, or 10,000 rows and non-virtual/virtual mode.
- Two columns per row.
- Virtual mode renders a 60-row app-owned window (120 cells).
- Non-virtual mode renders all rows; 1,000 rows means 2,000 cells.
- The benchmark page is `benchmarks/react-harness/`, served by Vite via `playwright.bench.config.ts`.
- The page is not wrapped in StrictMode.

## Methodology

### Core

- Fixed warm-up per case (default 10 iterations, capped by the sample count).
- Median, p95, and mean reported.
- Operations are run in-process against the same Node runtime.
- Timing uses `performance.now()`; sub-microsecond cases are dominated by timer resolution and
  should be treated as relative indicators, not absolute precision.
- Timing never asserts or fails CI.

### React

- Each operation is repeated three times after a warm-up update; median and p95 are reported.
- Each cell increments a benchmark-only render counter on every component render.
- Metrics are reset before each measured operation.
- `requestAnimationFrame` twice is used to include a browser paint window; this adds roughly
  one to two frame intervals (~30 ms on this host) to every operation. Use render counts and
  initial-render metrics for precise comparisons; use the operation times for coarse
  regressions only.
- Undo/redo is dispatched through the real keyboard bridge with a synthetic keydown event.
- The benchmark page is separate from package code; no instrumentation ships in
  `@zealakit/datagrid-react`.

## Final Core results

Medians from `core-final.log` (10k rows × 10 columns unless noted):

| Benchmark                             |                 Median |       p95 |
| ------------------------------------- | ---------------------: | --------: |
| Create store                          |                1.19 ms |   1.50 ms |
| Read state/selection/range            |              0.0002 ms | 0.0002 ms |
| Active/selected update                |              0.0009 ms | 0.0033 ms |
| Subscribe/unsubscribe 10k cells       |                2.81 ms |   7.05 ms |
| Edit commit with 10k cell subscribers |              0.0038 ms | 0.0075 ms |
| Start edit + draft + cancel           |              0.0012 ms | 0.0024 ms |
| Arrow navigation                      |               0.061 ms |  0.117 ms |
| Tab navigation                        |               0.117 ms |  0.135 ms |
| Set/clear full range, no subscribers  |               0.002 ms | 0.0032 ms |
| Query membership ×1M                  | 39.8 ms (~40 ns/query) |         — |
| Full range with 10k observed cells    |            **5.83 ms** |   5.85 ms |
| Serialize TSV 100×10                  |               0.076 ms |  0.098 ms |
| Parse TSV 100×10                      |               0.117 ms |  0.144 ms |
| Copy payload 100×10                   |               0.174 ms |  0.299 ms |
| Plan paste 100×10                     |               0.076 ms |  0.092 ms |
| Apply paste 100×10                    |               0.083 ms |  0.108 ms |
| Paste + undo + redo 20×10             |               0.023 ms |  0.047 ms |

### Before/after: affected-cell dedupe

`getAffectedCells` used `Array.some` per entry, making large range/paste notifications
quadratic. Replacing it with an ordered two-level `Map<rowId, Set<columnId>>` produced:

| Benchmark                          |    Before |   After |           Change |
| ---------------------------------- | --------: | ------: | ---------------: |
| Full range with 10k observed cells | 950.93 ms | 5.83 ms | **~163× faster** |

Other cases were within noise (for example, apply paste 100×10 moved from 0.077 ms to
0.083 ms; this was not treated as a regression).

## Final React results

Operation timings include the two-frame browser measurement floor. Render counts are the
primary signal.

| Scenario                | Initial render | Mounted cells | Update median | Update renders | Unrelated renders |
| ----------------------- | -------------: | ------------: | ------------: | -------------: | ----------------: |
| 100 rows, non-virtual   |        17.1 ms |           200 |       30.8 ms |              2 |                 0 |
| 1,000 rows, non-virtual |        80.6 ms |         2,000 |       31.7 ms |              2 |                 0 |
| 10,000 rows, virtual    |         9.0 ms |           120 |       31.1 ms |              2 |                 0 |
| 1,000 rows, virtual     |         8.9 ms |           120 |       31.1 ms |              2 |                 0 |

Additional render counts (median per operation):

| Operation                       | Renders |
| ------------------------------- | ------: |
| Selection update                |       2 |
| Range set (51 rows × 2 columns) |     102 |
| Editor start                    |       1 |
| Editor commit                   |       1 |
| Undo                            |       1 |
| Redo                            |       1 |
| Virtual window change           |     120 |

## Phase 6 regression re-run

Re-run after the Phase 1–6 public API/Base Component/Prebuilt refactor on the same host
(macOS M1 Pro, Node.js 26.5.1, Chromium from Playwright, React 19.3.1):

| Scenario                | Initial render | Mounted cells | Update median | Update renders | Unrelated renders |
| ----------------------- | -------------: | ------------: | ------------: | -------------: | ----------------: |
| 100 rows, non-virtual   |        15.9 ms |           200 |       30.9 ms |              2 |                 0 |
| 1,000 rows, non-virtual |        75.8 ms |         2,000 |       31.7 ms |              2 |                 0 |
| 10,000 rows, virtual    |         9.4 ms |           120 |       31.9 ms |              2 |                 0 |
| 1,000 rows, virtual     |         7.3 ms |           120 |       31.8 ms |              2 |                 0 |

Range (51×2): 102 affected renders; editor start/commit, undo, redo: 1 render each; virtual
window change: 120 renders. Core medians remained within the documented soft budgets (create
store ~1.95 ms; full range with 10k observed cells ~5.63 ms; TSV serialize/parse ~0.08/0.12 ms).
No render-count invariant regressed. Operation timings include the documented two-frame
measurement floor and are not CI gates.

## Cell data-revision fix

The benchmark exposed a correctness issue: `useDataGridCell` snapshots only contained
`active`/`selected`/`editing`. A paste or undo changes application values but not those booleans,
so React bailed out and the cell DOM could remain stale unless a parent rerendered.

Core now records a per-cell data version when a clipboard/history batch changes a cell. The
snapshot includes that version:

- data-only changes rerender only affected cells;
- draft-only notifications do not rerender the cell;
- unrelated cells still do not rerender.

This was verified by DOM assertions in clipboard/history tests and by the benchmark render
counts above.

## Plan 04 scenarios (`benchmarks/performance.bench.ts`)

Run with `pnpm bench:core` (add `--reporter=verbose --disableConsoleIntercept` to see the table).
Baseline: `performance-baseline.log`; final: `performance-final.log`. Medians, ms.

| Scenario                                  |       Before |        After | Change         |
| ----------------------------------------- | -----------: | -----------: | -------------- |
| B1 range extend, 1k observed cells        |        0.122 |        0.044 | 2.8x           |
| B1 range extend, 5k observed cells        |        0.568 |        0.042 | 13.5x          |
| B1 range extend, 20k observed cells       |        2.426 |        0.040 | 61x (now flat) |
| B2 replace one row, 10k rows × 20 cols    |         8.89 |         0.31 | 29x            |
| B2 replace one row, 100k rows × 20 cols   |        101.0 |         3.07 | 33x            |
| B3 reorder, 100k rows                     |         72.9 |         33.2 | 2.2x           |
| B4 paste 100×100 (sync / async validator) |  2.10 / 2.25 |  2.22 / 2.21 | unchanged      |
| B5 copy selectAll, 100k / 1M cells        | 24.6 / 263.7 | 19.6 / 233.5 | 1.25x / 1.13x  |
| B6 parse ~5 MB TSV, strict / lenient      |  92.9 / 93.7 |  18.1 / 18.5 | 5.1x           |

B4 is a latency check on an immediate validator; the concurrent pool matters for real async
validators. B9 (heap) is printed with the run; run Node with `--expose-gc` for stable numbers. An
interleaved A/B of `core.bench.ts` against the pre-change commit showed no regression (all ratios
0.79x-1.03x).

### Row model (B10 / B11)

| Scenario                                                 | Median ms |
| -------------------------------------------------------- | --------: |
| B10 sort 100k rows (text column)                         |        76 |
| B10 filter 100k rows (`includesText`, ASCII fast path)   |        31 |
| B11 edit an unsorted column with sort active (100k rows) |      0.02 |
| B11 edit the sorted column (re-sorts, 100k rows)         |        41 |

| B12 group 100k rows by 2 columns (toggle expand all) | 36 |
| B13 edit one data cell with grouping + sum aggregate (100k rows) | 0.012 |

Editing a column no stage reads never re-runs a stage (`row-model-sorting.test.ts` asserts it with
a comparator spy). Log: `performance-row-model.log`.

## Budgets and regression thresholds

No CI job fails on wall-clock timing. The hard gates are correctness/render-count invariants:

- A single-cell update must render the target and **zero unrelated mounted cells**.
- A draft update must not rerender a cell whose active/selected/editing state is unchanged.
- One 51×2 range update should render the 102 affected cells, not the whole grid.
- History/cut/paste operations must remain one logical operation.
- Core large-range notification must not become quadratic again.

Soft local budgets (same host/runtime, after warm-up):

- Core full-range notification with 10k observed cells: **< 20 ms** median.
- Core edit commit with 10k cell subscribers: **< 1 ms**.
- Arrow/Tab navigation: **< 1 ms**.
- TSV 100×10 serialize/parse: **< 1 ms** each.
- React 10k virtual initial render: **< 100 ms** in the dev benchmark.
- A repeated operation median may regress at most **2×** for Core and **1.5×** for browser
  timings before investigation; browser timings near the frame floor are not meaningful
  evidence on their own.

## Limitations

- Development React build, not a production minified build.
- Two `requestAnimationFrame` calls add a ~30 ms floor to every measured browser operation.
- One laptop, one Chromium version, one process; no statistical confidence intervals.
- Node timer resolution makes sub-microsecond Core results relative.
- No reliable heap measurement was available; memory behavior is covered by lifecycle tests
  and reference-release review, not a published heap budget.
- Non-virtual 10,000-row rendering was not included; 10,000 rows is exercised in the
  app-owned virtual window.
- No CI performance assertions.
