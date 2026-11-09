# Editing lifecycle

- **Status:** Phase 3 implemented; virtualization unmount/remount in Phase 6; editor accessibility relationships in Phase 7
- **Decision record:** [`ADR-0003`](decisions/0003-editing-session-model.md)

## Principles

1. The core never mutates application data. It holds a draft and coordinates commit.
2. Validation must pass before the optional commit orchestration callback is invoked.
3. Cancellation discards the draft and never produces a change.
4. Every session has an identity; stale async results cannot affect a newer session or a
   newer draft.
5. Commit and validation may be synchronous or asynchronous and remain predictable.
6. The core has no DOM keyboard event handling, focus, or editor-component knowledge.
7. Phase 3 is headless: no editor ID or editor component is stored on the session.

## Session state

```ts
type EditingSession<TRowId, TColumnId> = {
  readonly id: EditingSessionId;
  readonly cell: CellAddress<TRowId, TColumnId>;
  readonly initialValue: unknown;
  readonly draftValue: unknown;
  readonly revision: number;
  readonly status: "editing" | "validating" | "committing";
  readonly error: { phase: "validation" | "commit"; cause: unknown } | null;
};
```

- Session IDs are unique per grid instance (`edit-1`, `edit-2`, …) and never reused.
- `initialValue` is read from the column accessor when the session starts.
- `draftValue` starts as `initialValue` and is never written into rows.
- `revision` increments only when an accepted draft value changes. It is used with session
  ID to reject stale async results.
- `error` records the latest validation or commit failure; it is cleared on a subsequent
  draft update or async status transition.
- There is no `editorId` in Phase 3.

## Value semantics

Equality is `Object.is`:

- primitives compare by value;
- `NaN` equals `NaN`;
- `-0` and `0` are different;
- objects compare by reference only.

The core never deep-clones or structurally compares user values. A new object with equal
contents is a real draft change. Mutating an object in place is the consumer's
responsibility and may make draft/original comparisons unreliable.

## State machine

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Editing: beginEdit
  Editing --> Editing: updateDraft
  Editing --> Validating: commitEdit
  Editing --> Idle: cancelEdit
  Validating --> Editing: draft changed / validation failed
  Validating --> Committing: validation passed
  Validating --> Idle: cancelEdit
  Committing --> Idle: commit succeeded
  Committing --> Editing: commit failed
  Committing --> Committing: duplicate commit reports in progress
  Editing --> Idle: dispose
  Validating --> Idle: dispose (result ignored)
  Committing --> Idle: dispose (result ignored)
```

Only one session can be active. Starting another session while one is active returns
`session-active` without changing the existing session.

## Commands and results

### `beginEdit(cell)`

Returns:

- `{ status: 'started', session }` — new session created;
- `{ status: 'session-active', session }` — another session already exists;
- `{ status: 'invalid-cell', cell }` — row/column is not in the current model.

A successful start captures the initial value, sets active and selected to the cell, and
creates the session in one transaction. Invalid targets do not change state or throw.

### `updateDraft(sessionId, value)`

Returns:

- `{ status: 'updated', session }`;
- `{ status: 'unchanged', session }` — `Object.is` equality with the current draft;
- `{ status: 'invalid-session', sessionId }`;
- `{ status: 'commit-in-progress', session }` — the session is `committing`.

A changed draft is accepted while the session is `editing` or `validating`. If the session
was validating, it returns to `editing`, increments `revision`, and the in-flight commit
eventually resolves as `superseded`.

### `commitEdit(sessionId)`

Returns a `Promise<CommitResult>`:

| Status               | Meaning                                                                    |
| -------------------- | -------------------------------------------------------------------------- |
| `committed`          | Validation and commit orchestration succeeded; `change` is present.        |
| `unchanged`          | Draft equaled the original; session closed, no change event.               |
| `validation-failed`  | Validation rejected; session remains `editing`, error set.                 |
| `commit-failed`      | Commit orchestration rejected; session remains `editing`, draft preserved. |
| `invalid-session`    | Session was cancelled, expired, disposed, or never existed.                |
| `superseded`         | Draft changed during async validation; session remains active.             |
| `commit-in-progress` | Session is already `validating` or `committing`.                           |

Commit flow:

1. Validate the session ID and status.
2. A no-op draft closes the session immediately; validation/commit orchestration is skipped.
3. If a validator exists, set status `validating`, capture session ID and revision, and await
   its result.
4. Stale results are rejected: session changes/cancellation/disposal → `invalid-session`;
   draft revision change → `superseded`.
5. Validation failure returns to `editing` with `{ phase: 'validation', cause }`; the
   commit callback is not called.
6. Set status `committing`; invoke the optional commit callback and await it.
7. Commit failure returns to `editing` with `{ phase: 'commit', cause }`; the draft remains.
8. On success, close the session and return the change event.

The core does not assume a failed consumer commit rolled back application data.

### `cancelEdit(sessionId)`

Returns:

- `{ status: 'cancelled', sessionId, cell }` — draft discarded, session closed;
- `{ status: 'invalid-session', sessionId }` — no matching active session;
- `{ status: 'commit-in-progress', sessionId, cell }` — rejected while `committing`.

Cancellation during `validating` is allowed; the pending commit resolves as
`invalid-session`.

## Selection invariant

While a session is active, `editing.cell` must equal `activeCell` and `selectedCell`.
Therefore `setActiveCell`, `setSelectedCell`, and `clearSelection` throw while editing.
Adapters must commit or cancel before moving selection.

Commit/cancel leave active and selected on the edited cell.

## Draft isolation

- Drafts live on the session, never on row objects.
- The core never writes a draft into application data.
- The success result contains previous and committed values; the application persists them.
- External data updates during editing do not overwrite the draft. Row/column removal
  normalization is future work because data update commands do not exist yet.
- A cell may unmount while editing (virtualization). The session and draft remain; no commit
  or cancel is triggered. Remounting the editor restores the draft and focus.
- The editor may keep ephemeral local state for caret, selection, or IME composition, but
  the authoritative draft is the session's `draftValue`.

## Async validation and commit

- Validation and commit callbacks may return `void` or a promise.
- Session status remains observable while awaiting.
- Results are guarded by session ID and draft revision.
- A stale validation result cannot commit a changed draft or affect a newer session.
- A stale result after cancel/dispose cannot produce a change event.
- Commit failure preserves the draft for retry.
- Disposal ignores pending results.

No `AbortSignal` is required. The session/revision guard is the minimum correctness
mechanism.

## Validation contract

```ts
type EditContext<TRow, TRowId, TColumnId> = {
  readonly sessionId: EditingSessionId;
  readonly cell: CellAddress<TRowId, TColumnId>;
  readonly row: TRow;
  readonly column: GridColumn<TRow, TColumnId>;
  readonly previousValue: unknown;
  readonly value: unknown;
};

type EditValidationResult =
  | { readonly valid: true }
  | { readonly valid: false; readonly error: unknown };

type EditValidator<...> = (
  context: EditContext<...>,
) => EditValidationResult | Promise<EditValidationResult>;
```

- Validation runs only on a real value change.
- The context is frozen and contains the row and column definition.
- A thrown or rejected validator is treated as a validation failure with the thrown value
  as `error`.
- No cross-cell or cross-row validation is implemented.

## Commit orchestration

```ts
type EditCommitHandler<TRow, TRowId, TColumnId> = (
  context: EditContext<TRow, TRowId, TColumnId>,
) => void | Promise<void>;
```

The optional handler is injected by the adapter/consumer. It is called only after
validation passes and while the session is `committing`. The core awaits it before closing
the session. Application persistence belongs here or in the consumer that handles the
returned change event.

## Change event

```ts
type EditChange<TRowId, TColumnId> = {
  readonly type: "edit-committed";
  readonly sessionId: EditingSessionId;
  readonly cell: CellAddress<TRowId, TColumnId>;
  readonly previousValue: unknown;
  readonly value: unknown;
};
```

- Returned only in a successful `commitEdit` result.
- Frozen.
- No event bus; the caller receives it directly and is responsible for persistence.
- No change event is produced by no-op, validation failure, commit failure, cancellation,
  stale, or in-progress results.

## Failure and disposal policy

- Validation failure: session remains `editing`, draft preserved.
- Commit failure: session remains `editing`, draft preserved, retry allowed.
- Draft change during validation: attempt becomes `superseded`; session remains `editing`.
- Cancel during validation: attempt becomes `invalid-session`; session closes.
- Disposal: session clears; pending results resolve `invalid-session`; no change event.
- Editor/adapter unmount behavior is adapter-owned and outside the Core keyboard phase.

## Testing

Coverage lives in `packages/core/src/editing.test.ts`; see
`.agent/skills/testing/SKILL.md` for requirements.
