# ADR-0010: Virtualization integration and async focus restoration

- **Status:** Accepted; implemented in Phase 6
- **Date:** 2026-11-08
- **Related:** [`virtualization.md`](../virtualization.md), [`react-adapter.md`](../react-adapter.md), [`editor-contract.md`](../editor-contract.md)

## Context

The React adapter previously focused cells synchronously through a mounted-element registry.
Virtualized rendering can unmount the active or editing cell. Navigation must then:

1. keep Core active/editing state,
2. ask the application to make the target available,
3. wait for the target DOM node to register,
4. focus only if the request is still the latest and the target is still active,
5. give up if the target never appears.

The library must not own the virtualization engine, scroll container, measurements, or
alignment policy. Core must remain DOM- and framework-free. The active cell may legitimately
refer to an unmounted cell.

## Decision

### Adapter-level focus coordinator

Extend the React adapter's internal focus manager into a coordinator with:

- stable-ID registration using nested maps and a `Set` per cell;
- immediate focus when a target is mounted;
- a single pending focus request when the target is unmounted;
- optional `scrollToCell({ cell, reason })` callback;
- a configurable `focusTimeoutMs` (default 1000ms);
- request-generation and active-cell checks to reject stale focus;
- cleanup of disconnected elements and idempotent unregister;
- pending-request cancellation on disposal/new requests.

No DOM element or pending request enters Core. No second active-cell state is introduced.

### Public integration

Add an optional `virtualization` object to `DataGridOptions`:

```ts
type DataGridVirtualizationOptions<TRowId, TColumnId> = {
  readonly scrollToCell?: (context: {
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    readonly reason: "navigation" | "restore";
  }) => void | Promise<void>;
  readonly focusTimeoutMs?: number;
};
```

The callback is invoked only when the target is unmounted. Mounted cells focus immediately
without a scroll request. The app owns alignment, window range, measurement, and scroll
behavior. No virtualization dependency is added.

### Focus request rules

- Latest request wins. Starting a new request resolves the previous pending request false.
- Before focusing a registered target, verify it is still the Core active cell and the
  request is still current.
- Timeouts resolve false and leave active/editing state unchanged.
- Scroll callback throw/rejection settles the request false; pending waits otherwise.
- Duplicate registered elements are safe; the latest connected element is focused and
  cleanup does not remove unrelated elements.

### Editing

The existing Core editing session already survives DOM unmount. The adapter adds no
unmount-time commit/cancel. When the edited cell remounts, the editor remounts with the same
session/draft and calls `registerFocusTarget`, which focuses the remounted editor. Stale
editor callbacks are rejected by Core session guards.

### Scroll/focus separation

`scrollToCell` only requests availability. The adapter focuses after registration. Mounted
targets are treated as available; apps that render overscan outside the viewport remain
responsible for visibility or for not rendering irrelevant overscan.

## Consequences

### Positive

- Virtualized navigation/focus works without a library dependency.
- No Core changes were required.
- Active/editing state is not tied to mounted DOM.
- Rapid navigation cannot let an older request steal focus.
- Focus never waits indefinitely.
- The public API is one optional option plus a small callback context.

### Negative

- A target that never mounts leaves the active cell logically off-window and focus elsewhere.
- Overscan visibility is not detected; mounted means available.
- The app must implement scroll alignment and window updates.
- Focus requests have a timeout and may fail silently (no error channel).
- A focused cell unmounted without a pending request may lose browser focus.

## Alternatives

- **Core owns a DOM registry/pending focus:** rejected; Core remains DOM-free.
- **Mandatory TanStack Virtual/React Window:** rejected; violates library independence.
- **Adapter owns scroll container/measurement:** rejected; application ownership is clearer.
- **Always call scroll even for mounted cells:** rejected; causes unnecessary scroll and
  assumes visibility semantics the adapter cannot know.
- **Wait forever for registration:** rejected; unresolved targets must not hang focus.
- **Second React active-cell store:** rejected; duplicates Core state and risks divergence.
- **Commit/cancel on cell unmount:** rejected; virtualization unmounts are not user intent.

## Open issues

- Optional visibility callback for overscan cells.
- Focus restoration when the app unmounts a focused cell for unrelated reasons.
- Virtualized editing with columns removed from the mounted range.
- `aria-activedescendant` focus model, if a future adapter selects it.
