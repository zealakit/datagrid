# ADR-0013: Clipboard data, batch updates, and browser integration

- **Status:** Accepted; implemented in Phase 9
- **Date:** 2026-11-09
- **Related:** [`clipboard.md`](../clipboard.md), [`range-selection.md`](../range-selection.md), [`editor-contract.md`](../editor-contract.md), [`ADR-0012`](0012-range-selection-model.md)

## Context

Phase 8 added stable-ID range selection but no clipboard. The existing Core could commit one
editing session at a time through `commitEdit`; there was no batch update contract. Cut and
paste cannot be simulated by opening one editor session per cell: that would interrupt
editing, produce partial writes, duplicate identity, and lose the original payload on failure.

Core must remain framework- and DOM-free and must never mutate application data. The React
adapter must own browser clipboard events.

## Decision

### Clipboard value model and codec

Use a tagged rectangular model:

```ts
type ClipboardCell = { kind: "value"; value: unknown } | { kind: "empty" };
```

- Internal copy preserves heterogeneous values by reference.
- `null`/`undefined` copy as empty; cut/empty paste proposes `null`.
- TSV is the only external format, with a documented quoted dialect, rectangular
  normalization, and bounded parsing.
- No HTML/formula/Excel parsing, evaluation, or rich clipboard formats.

### Core owns planning, not data mutation

Add Core operations:

- `copySelection()` — synchronous range/single-cell capture and TSV serialization.
- `createCutPlan()` — capture payload and proposed clearing changes without mutation.
- `applyCut(plan)` — one batch application callback.
- `planPaste(data, target?)` — deterministic target resolution and change plan.
- `applyPaste(plan)` — validation then one batch application callback.
- `serializeClipboardData` / `parseClipboardText`.

Plans carry stable IDs and the store version. Apply rejects stale plans, duplicate plans, and
concurrent applies. Changed cells trigger one version increment and granular cell
notifications after a successful application commit.

### Smallest batch update contract

Add two `GridOptions` callbacks:

```ts
validateCellChange?: (change) => validation-result | Promise<validation-result>;
commitCellChanges?: (changes: readonly CellChange[]) => void | Promise<void>;
```

- The application owns actual data writes and atomicity.
- Paste validates every proposed changed cell before the batch commit.
- Cut clearing is not validated; removal of a required value should not be blocked by the
  same rule that validates pasted content.
- Unchanged values are omitted and never notified.
- The app receives the full batch once; Core provides no transaction/rollback framework.
- Without `commitCellChanges`, cut/paste planning returns `not-configured`.

This is deliberately narrower than a generic transaction API. It is exactly the boundary
needed for cut/paste and leaves storage/rollback policy with the application.

### Paste semantics

- Target defaults to active, then selected; target is the top-left.
- Offset target cells use stable IDs and navigation order.
- No expansion; any out-of-bounds target rejects the whole plan.
- No partial shifts or partial writes from Core.
- No read-only capability exists; validators/commit callbacks can reject.
- Empty cells propose `null`.
- Stale state changes reject the plan before application commit.

### React browser integration

- Add `useDataGridClipboard(grid, { onResult? })` returning `clipboardProps`
  (`onCopy`/`onCut`/`onPaste`).
- Use ClipboardEvent `clipboardData`; no async Clipboard API or permission dependency.
- Set `text/plain` synchronously for copy/cut. Cut writes the payload before applying the
  asynchronous clear batch.
- Skip editor-owned targets and events already prevented.
- Prevent browser default only after the library has a payload/plan to handle.
- Keep an adapter-local structured clipboard cache for internal typed paste; fall back to
  parsing external TSV. Clear it on unmount.
- Surface results and per-cell validation errors through `onResult`.
- No CSS, announcements, or clipboard UI.

### Accessibility

Clipboard success/failure/validation feedback is app-owned via a live region. The adapter does
not add clipboard announcements or change the range/focus model.

## Consequences

### Positive

- Core remains headless, deterministic, and free of browser APIs.
- Copy/cut/paste reuse stable range identity and navigation order.
- Cut captures before clearing and never opens per-cell editing sessions.
- One batch callback gives applications atomicity control without a framework.
- Plans are stale/duplicate protected and changes are granular.
- Tagged cells preserve empties, empty strings, heterogeneous internal values, Unicode, tabs,
  and newlines.
- React integration avoids permission APIs when events are available.

### Negative

- Applications must implement batch writes and atomicity.
- Cut is not validated; applications must decide whether clearing needs separate rules.
- No read-only capability; rejection is validator/commit-driven.
- No expansion/data shifting for oversized pastes.
- Empty external text is ambiguous for a single empty cell; internal cache handles it.
- Internal clipboard cache retains values until the next copy/cut or unmount.
- No HTML/rich/Excel clipboard support.
- At Phase 9, no undo/redo (added in Phase 10) or fill handle.

## Alternatives

- **Per-cell editing sessions for cut/paste:** rejected; interrupts editing, partial writes,
  and duplicate semantics.
- **Core mutates rows directly:** rejected; violates application ownership.
- **Generic transaction framework:** rejected; unnecessary for this phase.
- **Use async Clipboard API as primary:** rejected; permissions/environment variance and
  event-based access is sufficient.
- **Store clipboard in Core state:** rejected; system clipboard is adapter concern and
  retaining payloads in store snapshots would complicate equality.
- **HTML clipboard parsing:** rejected for security/scope.
- **Expand grid for oversized paste:** rejected; no model expansion contract.
- **Validate cut clearing with the paste validator:** rejected; clearing a required field
  would be impossible.

## Open issues

- Read-only/disabled capability model.
- Undo/redo and fill handle.
- Rich clipboard formats.
- Application-provided atomic batch extension.
- Programmatic clipboard methods/permission fallback.
- Vue/Svelte clipboard integration.
