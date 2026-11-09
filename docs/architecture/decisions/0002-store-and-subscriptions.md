# ADR-0002: Store and subscription strategy

- **Status:** Accepted; Phase 2 implemented the selection/store/subscription subset
- **Date:** 2026-11-08
- **Related:** [`store-and-subscriptions.md`](../store-and-subscriptions.md)

## Context

The core needs a framework-independent store with:

- one authoritative state snapshot per grid instance,
- granular updates so a draft change does not wake every mounted cell,
- stable references for unchanged state,
- predictable multi-command transactions,
- support for multiple independent grids,
- no external state-management dependency.

The main design choice is between global selector subscriptions and per-cell
subscriptions.

## Decision

Use a **central snapshot store with targeted per-cell channels** (Option C in the store
document).

The store exposes:

- `getState()` — a stable snapshot for the current transaction,
- `subscribe(listener)` — coarse notification for any committed transaction,
- `subscribeCell(address, listener)` — notification only for observed cells whose
  interaction or model state changed.

Cell channels are allocated lazily and removed when their last subscriber unsubscribes.

Transactions commit immutable state, notify coarse subscribers, then notify affected cell
subscribers once with deduplication. Unchanged slices retain their references. Commands are
explicit methods/operations, not a generic mutable dispatch surface.

## Consequences

### Positive

- One consistent snapshot for adapters and tests.
- Cell-level isolation is built into the core rather than reimplemented in three adapters.
- No third-party runtime dependency.
- Multiple instances are isolated by construction.
- Per-cell subscribers do not need to diff a full payload; they re-read the committed
  snapshot.

### Negative

- More implementation complexity than a selector-only store.
- The store must compute affected cells for each transaction correctly.
- Very broad model changes may fall back to invalidating all observed cells.
- Re-entrancy and notification ordering need tests.

## Alternatives

### Selector-only global store

Rejected for the initial architecture. It is simpler, but every mounted cell selector may
run for unrelated changes. The core would push selector/equality complexity into all
adapters, and the project explicitly wants granular subscriptions.

### Per-cell-only signals

Rejected. Active/selection/editing are grid-level concepts. Building a consistent snapshot
from per-cell signals adds complexity before there is a measured performance need.

### External state library

Rejected for now. Zustand/Redux/signals libraries add a dependency, bundle weight, and
semantics that may leak into adapter APIs. A measured requirement must justify replacing
the minimal store, with a new ADR.

## Guardrails

- No module-level mutable store singleton.
- Listeners are read-only; commands dispatched during notification are deferred to a
  follow-up transaction. This is implemented in Phase 2.
- A subscriber added during notification does not receive the in-flight transaction.
- Unsubscribe is idempotent and removes empty cell buckets.
- No payload allocations for unobserved cells.
- `dispose()` clears listeners and rejects further mutations/subscriptions; unsubscribe
  after disposal remains safe.

## Open points

- The command surface currently covers active/selected selection only. Data updates and
  editing commands require their own design.
- `subscribeCell` currently exposes only a notification; a derived cell accessor remains a
  future convenience question.
- Explicit multi-command transactions are not implemented; re-entrant commands are deferred
  individually.
