# Event flow

- **Status:** Phase 10 implements store-level single/range selection/editing, clipboard planning/batch updates, operation history, Core keyboard resolution, the React DOM/editor/pointer/clipboard/history bridge, virtualization-aware focus, and accessibility relationships
- **Depends on:** [`state-model.md`](state-model.md), [`editing-lifecycle.md`](editing-lifecycle.md), [`editor-contract.md`](editor-contract.md)

> Selection/editing commands, normalized keyboard resolution, navigation, commit
> coordination, the React DOM/editor bridge, and virtualized pending focus are implemented.
> The diagrams describe the current interaction path; Vue/Svelte bridges and a floating
> editor layer remain future work. There is no event bus: a successful `commitEdit` returns
> the `EditChange` in its result.

## Conventions

- **DOM event** — originates in an adapter and never enters core.
- **Command** — adapter-to-core intent such as `setActiveCell`, `setSelectedCell`,
  `setRange`, `extendRange`, `copySelection`, `createCutPlan`, `applyCut`, `planPaste`,
  `applyPaste`, `undo`, `redo`, `clearHistory`, `beginEdit`, `updateDraft`, `commitEdit`, or
  `cancelEdit`.
- **Store update** — one immutable transaction with coarse and per-cell notifications.
- **Commit result** — a discriminated result including `committed`, `unchanged`,
  `validation-failed`, `commit-failed`, `invalid-session`, `superseded`, or
  `commit-in-progress`.
- **Keyboard input** — normalized key/modifier/printable/composition/editor-claim data; no
  DOM event object enters Core.

Adapters translate DOM interactions into commands. Core never receives an event object.

## Cell click

```mermaid
sequenceDiagram
  autonumber
  participant User
  participant Adapter as Framework adapter
  participant Store as Core store
  participant Cell as Cell subscribers

  User->>Adapter: pointer click on a cell
  Adapter->>Adapter: read stable row/column identity
  Adapter->>Store: setRange(address, address)
  Store->>Store: transaction: single-cell range + active/selected = address
  Store-->>Adapter: notify state subscribers
  Store-->>Cell: notify previous and next active/selected cells
  Adapter->>Adapter: render focus/selection, optionally focus cell
```

The adapter must derive the address from stable row/column IDs, never from a visual index.
The core does not inspect the DOM or focus the element.

## Range extension

```mermaid
sequenceDiagram
  autonumber
  participant User
  participant Adapter as React adapter
  participant Core
  participant Store
  participant Focus as Focus coordinator

  User->>Adapter: Shift+Arrow
  Adapter->>Core: handleKeyboardInput({ shiftKey: true })
  Core->>Store: getNavigationOrder()
  Core->>Core: resolve focus target and preserve range anchor
  Core->>Store: extendRange(target)
  Store->>Store: transaction: range.focus + active/selected = target
  Store-->>Adapter: range-extended + resolved bounds
  Adapter->>Focus: requestFocus(target)
  Focus->>Focus: focus mounted target or wait for virtualized registration
```

Normal arrows use `selectCell`, which clears the range. Tab/Shift+Tab keep their established
navigation/commit paths and clear the range. Starting an edit clears the range. Pointer-down
uses the same `setRange`/`extendRange` operations with stable-ID resolution.

## Clipboard copy and paste

```mermaid
sequenceDiagram
  autonumber
  participant User
  participant Adapter as React adapter
  participant Browser as Clipboard
  participant Core
  participant App as Application data

  User->>Adapter: Ctrl/Cmd+C
  Adapter->>Browser: write ClipboardEvent text/plain
  Adapter->>Core: copySelection()
  Core-->>Adapter: tagged data + TSV
  User->>Adapter: Ctrl/Cmd+V
  Adapter->>Browser: read ClipboardEvent text/plain
  Adapter->>Core: planPaste(data, active)
  Core->>Core: resolve stable targets, build changes
  Core->>Core: per-cell validation
  Core->>App: commitCellChanges(changes)
  App-->>Core: success / failure
  Core-->>Adapter: pasted / validation-failed / stale / commit-failed
  Core->>Core: version + changed-cell notifications
```

Cut uses the same path with a synchronous payload capture, then one application batch clear.
Core never reads/writes the system clipboard or mutates rows.

## Undo/redo

```mermaid
sequenceDiagram
  autonumber
  participant User
  participant Adapter as React adapter
  participant Core
  participant App as Application data

  User->>Adapter: Ctrl/Cmd+Z
  Adapter->>Adapter: ignore if editor-owned or event prevented
  Adapter->>Core: undo()
  Core->>Core: read operation, resolve stable cells
  Core->>App: current value conflict check
  alt conflict / invalid cell / failure
    Core-->>Adapter: conflict / invalid-cell / commit-failed
  else values match
    Core->>App: commitCellChanges(inverse changes)
    App-->>Core: success
    Core->>Core: move operation to redo stack
    Core->>Core: version + affected-cell notifications
    Core-->>Adapter: undone
  end
```

Redo is the symmetric direction. The stack pointer moves only after a successful application.
History state notifications do not notify grid cells unless the inverse batch changes data.

## Cell double click and edit start

```mermaid
sequenceDiagram
  autonumber
  participant User
  participant Adapter as Framework adapter
  participant Core
  participant Editor

  User->>Adapter: double click cell
  Adapter->>Core: selectCell(address)
  Adapter->>Core: beginEdit(address)
  Core->>Core: capture initial value, create session ID
  Core-->>Adapter: started result + state notification
  Adapter->>Adapter: resolve column editor component
  Adapter->>Editor: mount editor with draft/session props
  Editor->>Adapter: registerFocusTarget(element)
  Adapter->>Editor: focus registered element
  Editor-->>Adapter: user input
  Adapter->>Core: updateDraft(value)
  Core-->>Adapter: per-cell draft notification
```

If a different edit session is already active, `beginEdit` is rejected. The adapter must
explicitly commit or cancel the current session first; it must not rely on an implicit
auto-commit.

## Commit with validation success

```mermaid
sequenceDiagram
  autonumber
  participant User
  participant Editor
  participant Adapter as Framework adapter
  participant Core
  participant Consumer

  User->>Editor: Enter / commit control
  Editor->>Adapter: commit()
  Adapter->>Core: commitEdit(sessionId)
  Core->>Core: status = validating
  Core->>Consumer: validateEdit(context) (optional)
  Consumer-->>Core: valid
  Core->>Core: status = committing
  Core->>Consumer: commitEdit(context) (optional)
  Consumer-->>Core: resolved
  Core->>Core: clear session
  Core-->>Adapter: CommitResult { committed, change }
  Adapter->>Adapter: unmount editor, restore cell focus
```

Validation and commit callbacks may be synchronous or asynchronous. The core waits for
each result and uses the session ID and draft revision to reject stale results.

## Validation failure

```mermaid
sequenceDiagram
  autonumber
  participant User
  participant Editor
  participant Adapter as Framework adapter
  participant Core
  participant Consumer

  User->>Editor: Enter / commit control
  Editor->>Adapter: commit()
  Adapter->>Core: commitEdit(sessionId)
  Core->>Consumer: validateEdit(context)
  Consumer-->>Core: invalid(error)
  Core->>Core: status = editing, error set
  Core-->>Adapter: CommitResult { validation-failed, error }
  Adapter->>Editor: keep mounted, show error (future)
  Note over Core,Consumer: commit callback is never invoked
```

Failed validation never commits. The draft remains editable, and the user can correct it
or cancel.

## Cancel

```mermaid
sequenceDiagram
  autonumber
  participant User
  participant Editor
  participant Adapter as Framework adapter
  participant Core

  User->>Editor: Escape / cancel control
  Editor->>Adapter: cancel()
  Adapter->>Core: cancelEdit(sessionId)
  Core->>Core: discard draft, clear session
  Core-->>Adapter: CancelEditResult { cancelled }
  Adapter->>Adapter: unmount editor, restore cell focus
```

Cancellation during `validating` invalidates the pending validation result. Cancellation is
rejected while `committing`, because the consumer commit has already started.

## Cell navigation request

```mermaid
sequenceDiagram
  autonumber
  participant User
  participant Adapter as Framework adapter
  participant Core
  participant Store as Core store

  User->>Adapter: Arrow key on focused cell
  Adapter->>Adapter: normalize key, composition, editor claim
  Adapter->>Core: handleKeyboardInput(normalized input)
  Core->>Store: getNavigationOrder()
  Core->>Store: selectCell(next address) or clamp
  Store-->>Core: moved / clamped / unavailable
  Core-->>Adapter: KeyboardResult
  Adapter->>Adapter: request focus for target
  alt target mounted
    Adapter->>Adapter: focus immediately
  else target unmounted
    Adapter->>Consumer: scrollToCell({ cell, reason })
    Consumer-->>Adapter: target mounts/registers
    Adapter->>Adapter: focus after registration
  end
```

Core resolves logical navigation from cached stable row/column IDs. It does not scroll,
focus, or query the DOM. Arrows are ignored while editing; Tab/Enter coordinate commit and
navigation through the existing editing API.

## Editor claiming keyboard events and IME

```mermaid
sequenceDiagram
  autonumber
  participant User
  participant Editor
  participant Adapter as Framework adapter
  participant Core

  User->>Editor: keydown (while editing)
  alt Editor claims key
    Editor->>Editor: preventDefault() and/or stopPropagation()
    Adapter->>Core: handleKeyboardInput({ editorClaimsKey: true })
    Core-->>Adapter: ignored / editor-owned
  else Editor does not claim key
    Editor-->>Adapter: key bubbles
    Adapter->>Core: handleKeyboardInput({ editorClaimsKey: false })
    Core-->>Adapter: command result
  end

  User->>Editor: compositionstart
  Editor-->>Adapter: composing = true
  User->>Editor: keydown during composition
  Adapter->>Core: handleKeyboardInput({ isComposing: true })
  Core-->>Adapter: ignored / composing
  User->>Editor: compositionend
  Editor-->>Adapter: composing = false
  Adapter->>Core: subsequent normalized keyboard input / updateDraft
```

DOM capture, focus checks, editor claims, and composition listeners live in the adapter.
Core only resolves normalized input and returns discriminated keyboard results. The React
adapter uses `nativeEvent.isComposing`, `keyCode === 229`, and `defaultPrevented` for this
bridge, then applies cell focus after navigation or committed/cancelled results.

## Virtualized target focus

```mermaid
sequenceDiagram
  autonumber
  participant Core
  participant Adapter as React focus coordinator
  participant App as Application/window
  participant Cell as Target cell

  Core-->>Adapter: KeyboardResult { navigated, to }
  Adapter->>Adapter: requestFocus(to, latest token)
  alt mounted
    Adapter->>Cell: focus()
  else unmounted
    Adapter->>App: scrollToCell({ cell: to, reason })
    App->>App: update window/scroll
    App->>Cell: render target
    Cell->>Adapter: registerCell(to, element)
    Adapter->>Adapter: check latest token + active cell
    Adapter->>Cell: focus()
  end
```

A newer request cancels the previous pending request. A timeout resolves the old request
without changing active/editing state. Cell registration is by stable IDs, and disconnected
elements are ignored. Editing sessions are Core state, so a virtualized editor unmount does
not commit or cancel.

## Conceptual domain events (future; no event bus)

The table below describes future adapter-facing events. Core returns commit/edit/keyboard
outcomes through command results instead of broadcasting them.

| Event                 | Emitted after            | Purpose                                   |
| --------------------- | ------------------------ | ----------------------------------------- |
| `active-cell-changed` | Active state transaction | Adapters may focus/render                 |
| `selection-changed`   | Selection transaction    | Adapters render selection                 |
| `edit-started`        | Session creation         | Adapter mounts editor                     |
| `edit-draft-changed`  | Draft update             | Editor binding or cell subscribers update |

Focus requests are adapter-internal promises/commands, not domain events.
| `edit-validation-failed` | Validation rejects | Adapter shows validation error |
| `edit-committed` | Consumer commit succeeds | Adapter unmounts editor and updates UI |
| `edit-commit-failed` | Consumer commit rejects | Adapter shows commit error, keeps draft |
| `edit-cancelled` | Cancel or cell removal | Adapter unmounts editor |
| `cell-state-invalidated` | Broad model change | Subscribers re-read their cell state |

Event names are working names. The implementation may expose events through a single
typed emitter or through store subscriptions; do not duplicate both notification paths for
the same change without a documented reason.

## Async ordering guarantees

- A session cannot emit a commit event before its validation result is accepted.
- A stale result never emits a terminal event for the current session.
- A cancellation emits exactly once and suppresses the pending validation/commit outcome
  according to the policies in [`editing-lifecycle.md`](editing-lifecycle.md).
- Store notifications are synchronous after the transaction commits.
- Framework rendering is batchable and may occur after notifications.
