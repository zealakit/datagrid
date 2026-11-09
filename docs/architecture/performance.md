# Performance: benchmarks and targeted optimization

- **Status:** Phase 11 implemented
- **Decision record:** [`ADR-0015`](decisions/0015-performance-and-cell-data-revisions.md)
- **Benchmark instructions/results:** [`../../benchmarks/README.md`](../../benchmarks/README.md)

## Scope

Phase 11 establishes reproducible Core and React benchmarks, records a baseline, and applies
only evidence-backed changes. No product feature was added.

## Infrastructure

### Core

`benchmarks/core.bench.ts` runs under Vitest with Node's `performance.now()`:

```bash
pnpm bench:core
```

- Deterministic 10,000 × 10 dataset plus a 100 × 10 clipboard payload.
- Warm-up iterations, then median/p95/mean.
- Covers store creation, reads, selection, subscriptions, editing, keyboard navigation,
  range operations/membership/notification, TSV, copy/paste planning/application, and
  history.
- Timing output is informational; CI does not fail on timing.

### React

`apps/playground/benchmark.html` is a separate Vite entry, loaded without StrictMode:

```bash
PLAYWRIGHT_BROWSERS_PATH="$PWD/.playwright-browsers" pnpm exec playwright install chromium
PLAYWRIGHT_BROWSERS_PATH="$PWD/.playwright-browsers" pnpm bench:react
```

- Query parameters: `rows=100|1000|10000`, `virtual=0|1`.
- Two columns; app-owned table and app-owned 60-row virtual window.
- Benchmark-only render counters and `window.__bench` controls live in the playground
  benchmark feature, not in the published package.
- `benchmarks/react/benchmark.spec.ts` drives Playwright, repeats operations, and reports
  medians/p95 plus render counts.
- Two `requestAnimationFrame` calls include a paint window and add a ~30 ms floor on this host.
  Render counts and initial-render timing are the reliable signals.

See [`benchmarks/README.md`](../../benchmarks/README.md) for commands, environment, and
tables.

## Baseline and identified bottlenecks

The initial Core baseline showed:

- full range with 10,000 observed cells: **~951 ms**;
- same range with no subscribers: **~0.002 ms**;
- 1M membership queries: **~37 ms** (~37 ns/query);
- 100×10 copy/plan/apply: **~0.1–0.2 ms** each;
- navigation: **~0.06–0.12 ms**.

The large-range/subscriber case was the clear bottleneck. `getAffectedCells` deduplicated with
`Array.some` per entry, making notification O(n²) in the number of changed cells. A paste or
range update touching many cells hit the same path.

## Optimizations implemented

### 1. Linear affected-cell deduplication

Replaced the array scan with an ordered two-level key set:

```ts
const seen = new Map<TRowId, Set<TColumnId>>();
```

Order is preserved, duplicate cells are removed, and no identity concatenation or index is
introduced. This is O(n) in the number of affected cells.

Evidence:

| Benchmark                          |    Before |   After |
| ---------------------------------- | --------: | ------: |
| Full range with 10k observed cells | 950.93 ms | 5.83 ms |

Other Core cases stayed within noise. No cache or reactive framework was introduced.

### 2. Per-cell data versions for React data-only changes

The browser benchmark exposed a correctness/performance gap: `useDataGridCell` snapshots
contained only `active`/`selected`/`editing`. Paste/cut/undo change application values without
changing those booleans, so `useSyncExternalStore` could bail out and leave stale cell DOM.

Core now records a per-cell data version when a successful clipboard/history batch changes
that cell. `useDataGridCell` includes this version in its internal snapshot cache. Result:

- a data-only update rerenders the changed cell;
- a draft-only notification does not rerender the cell when selection/editing booleans are
  unchanged;
- unrelated cells remain untouched.

This is granular by construction; no broad version/context update was added.

### Not implemented

- No blanket `memo`/`useMemo`/`useCallback` additions.
- No context or store rewrite.
- No reactive signals framework.
- No additional caches beyond the per-cell data-version map.
- No React virtualization engine changes.

## Subscription architecture findings

- Per-cell subscriptions are nested maps keyed by stable IDs.
- Active/selected updates notify only the previous/next cells and affected range membership.
- Range changes notify only observed cells whose membership changed.
- History-only state changes use a separate subscription and do not notify cells.
- Clipboard/history data batches now notify only changed cells and set data versions for those
  cells.
- No-op updates do not notify.
- Current membership remains O(1) with ordered-index bounds; the 1M-query case is ~40 ns/query.

## Results

### Core (final medians)

| Case                             |    Median |
| -------------------------------- | --------: |
| Create 10k×10 store              |   1.19 ms |
| Edit commit with 10k subscribers | 0.0038 ms |
| Arrow navigation                 |  0.061 ms |
| Tab navigation                   |  0.117 ms |
| TSV serialize 100×10             |  0.076 ms |
| TSV parse 100×10                 |  0.117 ms |
| Copy 100×10                      |  0.174 ms |
| Plan paste 100×10                |  0.076 ms |
| Apply paste 100×10               |  0.083 ms |
| Full range + 10k observed cells  |   5.83 ms |

### React (final medians)

| Scenario          | Initial render | Mounted | Single-cell update | Update renders | Unrelated |
| ----------------- | -------------: | ------: | -----------------: | -------------: | --------: |
| 100 non-virtual   |        17.1 ms |     200 |           30.8 ms* |              2 |         0 |
| 1,000 non-virtual |        80.6 ms |   2,000 |           31.7 ms* |              2 |         0 |
| 10,000 virtual    |         9.0 ms |     120 |           31.1 ms* |              2 |         0 |
| 1,000 virtual     |         8.9 ms |     120 |           31.1 ms* |              2 |         0 |

\* Includes the ~30 ms two-frame measurement floor. Selection, edit start/commit, undo, and
redo each render 1–2 affected cells; a 51×2 range update renders 102 cells.

## Performance budgets

Hard correctness gates:

- single-cell update: target renders, **zero unrelated cells**;
- draft-only update: no cell render for unchanged view state;
- range update: only affected observed cells;
- edit/cut/paste: one history operation and one batch write;
- no quadratic notification path.

Soft local timing budgets (same M1 Pro/Node/Chromium, after warm-up):

- 10k-observed full range: **< 20 ms** median;
- edit commit with 10k subscribers: **< 1 ms**;
- navigation: **< 1 ms**;
- TSV 100×10: **< 1 ms** each;
- 10k virtual initial render: **< 100 ms**;
- investigate a Core median regression over **2×** or a browser timing regression over
  **1.5×**; do not use near-frame-floor browser values alone as evidence.

## Memory and lifecycle

- History is limited (default 100) and eviction/clear release operation references.
- Per-cell data versions are bounded by the cell model, not operations.
- Clipboard structured data is adapter-local and cleared on hook unmount.
- Cell subscriptions and focus registrations are cleaned up on unmount.
- Existing tests cover duplicate registration, stale elements, editor remount, and focus
  fallback.
- This phase does not publish heap numbers; browser heap measurement was not reliable enough
  to be a regression gate.

## Known limitations

- Development builds and a single host/browser.
- Two-frame measurement floor makes browser milliseconds coarse.
- Timer resolution makes sub-microsecond Core results relative.
- No production-build or CI performance gate.
- Non-virtual 10,000-row rendering was not measured; virtual 10,000 rows is.
- No heap-profiling result or memory budget.
- Further optimization requires a new benchmark showing a real bottleneck.
  EOF
