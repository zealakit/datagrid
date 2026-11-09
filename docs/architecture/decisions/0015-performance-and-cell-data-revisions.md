# ADR-0015: Evidence-based performance and cell data revisions

- **Status:** Accepted; implemented in Phase 11
- **Date:** 2026-11-09
- **Related:** [`performance.md`](../performance.md), [`store-and-subscriptions.md`](../store-and-subscriptions.md), [`react-adapter.md`](../react-adapter.md)

## Context

Phases 2–10 added granular cell subscriptions, range notifications, clipboard batches, history,
and virtualization. No benchmark infrastructure or pre-optimization baseline existed. The
range notification path collected changed observed cells and deduplicated them with an array
scan.

A minimal benchmark setup was added for Core (Node/Vitest) and React (separate browser page with
Playwright). Measurements were taken before any optimization.

## Decision

### Optimize only measured hot paths

The Core benchmark identified one dominant bottleneck:

- full range with 10,000 observed cells: **~951 ms**;
- same range with no subscribers: **~0.002 ms**.

`getAffectedCells` used `Array.some` for each entry, making deduplication quadratic in the
number of changed cells. Replace it with an ordered two-level `Map<rowId, Set<columnId>>`.

- Preserves notification order.
- Handles arbitrary generic IDs with SameValueZero map/set semantics.
- Does not concatenate IDs or use array indices.
- Does not introduce a reactive framework or broad cache.

No other Core optimization was justified by the baseline. Membership queries were already
~40 ns; navigation, editing, TSV, and clipboard planning were sub-millisecond.

### Per-cell data revisions for data-only React updates

The browser benchmark exposed a correctness gap: `useDataGridCell` snapshots only contained
active/selected/editing booleans. Paste/cut/undo data changes do not change those booleans; React
could bail out and leave stale cell DOM unless a parent happened to rerender.

Add a per-cell data version in Core, written when a clipboard/history batch commits changed
cells. Include it in the hook's internal snapshot cache.

- Only changed cells get a new data version.
- Selection/editing behavior is unchanged.
- Draft-only notifications do not change the data version, so typing does not rerender the
  cell for view-state-unchanged updates.
- The version map is bounded by the cell model and cleared on disposal.

### Do not add speculative React optimizations

The benchmark showed the target cell rendering 2 times for the edit path and unrelated cells 0
times across 100/1,000/10,000-row scenarios. No evidence justified blanket `memo`, additional
`useCallback`/`useMemo`, context changes, or a state-management rewrite. None were added.

### Benchmark infrastructure

- Core: `benchmarks/core.bench.ts`, Node/Vitest, warm-up + median/p95/mean.
- React: separate `apps/playground/benchmark.html` entry and Playwright spec; 100/1,000/10,000
  rows, virtual and non-virtual, render counters.
- Timing is not a CI gate. Render-count/correctness invariants are.
- Benchmark instrumentation stays in the playground; no counters ship in the package.

## Consequences

### Positive

- Large group notifications are linear instead of quadratic: ~951 ms → ~5.8 ms on the measured
  case (roughly 163×).
- Data-only paste/cut/undo updates now render affected cells correctly without broad rerenders.
- Draft updates avoid an extra cell rerender.
- Reproducible baselines and commands exist.
- Optimization decisions are tied to measurements.

### Negative

- A per-cell version map adds a small memory cost bounded by the model, plus a map lookup in
  `useDataGridCell` snapshots.
- Browser timings include a two-frame floor and are coarse.
- Benchmarks run in development mode on one host/browser; they are guidance, not CI gates.
- No reliable heap budget is published.

## Alternatives

- **Full store/state rewrite or signals framework:** rejected; no measured need.
- **Blanket memoization:** rejected; unrelated cells already do not rerender.
- **Return a new cell snapshot on every notification:** rejected; it would rerender on draft
  typing and other state-only notifications.
- **Broad global data version:** rejected; it would rerender every mounted cell.
- **Keep O(n²) deduplication:** rejected; measured ~951 ms for a realistic large range.
- **Use a concatenated ID key:** rejected; violates arbitrary-ID identity and can collide.
- **Timing-based CI gates:** rejected; noisy and environment-dependent.

## Open issues

- Production-build benchmarking and additional hardware/browser coverage.
- Reliable heap profiling and memory budgets.
- Further optimization only after new measured evidence.
- No product features in this phase.
  EOF
