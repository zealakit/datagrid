# ADR-0003: Editing session model

- **Status:** Accepted; Phase 3 implemented
- **Date:** 2026-11-08
- **Related:** [`editing-lifecycle.md`](../editing-lifecycle.md)

## Context

Editing must not mutate application data before commit. Validation can fail, commit can be
asynchronous and fail, and cancellation must discard the draft. The core also needs to
ignore stale async results when the draft changes or a new session starts.

## Decision

Use an explicit, identifiable editing session with a small state machine:

- statuses: `editing`, `validating`, `committing`,
- draft stored in the session, never in row data,
- `initialValue`, `draftValue`, monotonic `revision`, and unique `sessionId`,
- validation before the consumer commit callback,
- commit callback injected by the adapter/consumer; core does not write data,
- session and revision guards for all async results,
- validation failure returns to `editing` and never calls commit,
- commit failure returns to `editing` with the draft preserved,
- cancellation discards the draft and is rejected while committing,
- one active session per grid instance.

Terminal outcomes are delivered through discriminated commit/cancel results. A successful
commit returns an `EditChange`; there is no event bus.

## Consequences

### Positive

- Clear separation between draft and application data.
- Predictable async behavior under races.
- Consumers receive one canonical commit payload and event.
- The adapter can show validating/committing states without guessing.
- Sessions are traceable in events and tests.

### Negative

- More state than an uncontrolled editor.
- Core must coordinate injected async callbacks.
- Commit failure cannot roll back partially applied consumer changes.
- Cancellation during commit is disallowed, which must be reflected in adapter UI.

## Alternatives

### Editor-local draft, commit directly from the editor

Rejected. It duplicates lifecycle logic in every adapter, makes validation/commit
coordination inconsistent, and risks data mutation before validation.

### Auto-commit on draft change

Rejected. It violates the explicit commit requirement, creates noisy events, and makes
async validation/commit races harder to reason about.

### Auto-commit the previous session when another cell is edited

Rejected. Implicit commits are surprising and complicate validation failure handling. The
adapter must commit or cancel explicitly.

### Optimistic local commit before consumer confirmation

Rejected for the core. Optimistic UI may be an adapter/consumer strategy, but the core's
session must not claim success before the consumer callback resolves.

## Open points

- Public editor API for displaying validation errors.
- Default commit-on-blur and cancel-on-Escape behavior (adapter policy).
- Whether commit callbacks need an abort signal for disposal/navigation; not required for
  the initial implementation.
- Final public adapter surface for `EditChange` and result types; Phase 3 keeps them
  internal to the private core.
