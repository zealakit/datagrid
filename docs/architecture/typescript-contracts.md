# TypeScript contracts

- **Status:** v1.0.0-beta.1 release candidate; public types include virtualization, accessibility, range, clipboard, history, batch updates, and internal cell data versions.
- **Rules:** strict mode, `type` aliases, no `any`, no unnecessary generics

These contracts describe the current internal implementation. The core package remains
private; adapters own public declarations.

## Identity

```ts
type CellAddress<TRowId, TColumnId> = {
  readonly rowId: TRowId;
  readonly columnId: TColumnId;
};

type EditingSessionId = string & { readonly __brand: "EditingSessionId" };
type CellValue = unknown;
```

- `TRowId` and `TColumnId` are generic and unconstrained so internal maps can use
  primitives, symbols, or object references accepted by `Map`.
- Do not concatenate IDs into a string cell key.
- Do not default to `string` in internal contracts.
- `createCellAddress` returns a frozen address.
- `cellAddressesEqual` uses SameValueZero ID comparison and supports `null`.
- `EditingSessionId` is generated per instance (`edit-1`, `edit-2`, …) and never reused.

## Grid inputs

```ts
type GridColumn<TRow, TColumnId> = {
  readonly id: TColumnId;
  readonly getValue: (row: TRow) => CellValue;
};

type GridOptions<TRow, TRowId, TColumnId> = {
  readonly rows: readonly TRow[];
  readonly columns: readonly GridColumn<TRow, TColumnId>[];
  readonly getRowId: (row: TRow, index: number) => TRowId;
  readonly validateEdit?: EditValidator<TRow, TRowId, TColumnId>;
  readonly commitEdit?: EditCommitHandler<TRow, TRowId, TColumnId>;
};

type BeginEditOptions = {
  readonly initialDraftValue?: CellValue;
};
```

Inference guidance:

- `TRow` is inferred from `rows`.
- `TColumnId` is inferred from the column IDs.
- `TRowId` is inferred from `getRowId`'s return type.
- Avoid a fourth generic for cell value. Values are `unknown` internally and narrowed at
  the adapter/editor boundary when a concrete editor requires a type.
- Do not require consumers to annotate generics manually for the common case.

`getValue` is read only. It initializes `initialValue` when editing starts; the core never
writes through it.

## React virtualization types

```ts
type DataGridFocusReason = "navigation" | "restore";

type DataGridScrollToCellContext<TRowId, TColumnId> = {
  readonly cell: DataGridCellAddress<TRowId, TColumnId>;
  readonly reason: DataGridFocusReason;
};

type DataGridScrollToCell<TRowId, TColumnId> = (
  context: DataGridScrollToCellContext<TRowId, TColumnId>,
) => void | Promise<void>;

type DataGridVirtualizationOptions<TRowId, TColumnId> = {
  readonly scrollToCell?: DataGridScrollToCell<TRowId, TColumnId>;
  readonly focusTimeoutMs?: number;
};
```

- `virtualization` is optional on `DataGridOptions`; existing consumers are unaffected.
- `scrollToCell` is called only for unmounted targets.
- The callback receives stable identity, not indices; the app maps IDs to its own
  virtualization indices.
- `focusTimeoutMs` defaults to 1000ms and does not alter Core active/editing state.
- No DOM registry, element, or pending request is exposed publicly.

## Range types

Core:

```ts
type CellRange<TRowId, TColumnId> = {
  readonly anchor: CellAddress<TRowId, TColumnId>;
  readonly focus: CellAddress<TRowId, TColumnId>;
};

type ResolvedCellRange<TRowId, TColumnId> = {
  readonly anchor: CellAddress<TRowId, TColumnId>;
  readonly focus: CellAddress<TRowId, TColumnId>;
  readonly rowStart: TRowId;
  readonly rowEnd: TRowId;
  readonly columnStart: TColumnId;
  readonly columnEnd: TColumnId;
  readonly rowDirection: "forward" | "backward" | "none";
  readonly columnDirection: "forward" | "backward" | "none";
};

type RangeChangeResult<TRowId, TColumnId> =
  | { status: "set"; range: ResolvedCellRange<TRowId, TColumnId> }
  | { status: "unchanged"; range: ResolvedCellRange<TRowId, TColumnId> }
  | { status: "invalid-cell"; cell: CellAddress<TRowId, TColumnId> };
```

The React adapter mirrors these as `DataGridRange`, `DataGridResolvedRange`,
`DataGridRangeChangeResult`, `DataGridExtendRangeResult`,
`DataGridCollapseRangeResult`, and `DataGridClearRangeResult`.

- Raw ranges store only stable anchor/focus addresses; boundaries/directions are derived.
- `GridState`/`GridSelectionState` include the raw range; `getRange()` returns the cached
  resolved range or null.
- `useDataGridRange` returns the resolved range; `useDataGridCell.selected` is true for
  selectedCell or range membership.
- No indices or DOM elements are part of the range contract.

## Clipboard and batch types

Core:

```ts
type ClipboardCell = { kind: "value"; value: unknown } | { kind: "empty" };

type ClipboardData = {
  readonly rows: readonly (readonly ClipboardCell[])[];
};

type CellChange<TRow, TRowId, TColumnId> = {
  readonly cell: CellAddress<TRowId, TColumnId>;
  readonly row: TRow;
  readonly column: GridColumn<TRow, TColumnId>;
  readonly previousValue: unknown;
  readonly value: unknown;
};

type GridOptions = {
  // ...
  validateCellChange?: (change) => ValidationResult | Promise<ValidationResult>;
  commitCellChanges?: (changes: readonly CellChange[]) => void | Promise<void>;
};

type ClipboardParseResult =
  | { status: "ok"; data: ClipboardData }
  | { status: "invalid"; reason: string }
  | { status: "too-large" };
```

The Core store exposes `copySelection`, `createCutPlan`, `applyCut`, `planPaste`, and
`applyPaste`; `serializeClipboardData`/`parseClipboardText` are Core exports. The React
adapter mirrors only the application-facing helpers: `DataGridCellChange`,
`DataGridCellChangeValidator`, `DataGridCellChangeCommitHandler`,
`DataGridClipboardOperationResult`, `DataGridClipboardOptions`, and
`DataGridClipboardResult`/`DataGridClipboardProps`.

- Clipboard plans carry monotonically increasing IDs and a store version.
- `commitCellChanges` receives the full batch once; application atomicity is external.
- `validateCellChange` applies to paste only; cut clearing is not validated.
- No Core or public React type references the system clipboard or DOM.
- Public `useDataGridClipboard` returns event props and reports operation results through an
  app callback; plans are internal to the adapter.

## History types

Core:

```ts
type HistoryCellChange<TRowId, TColumnId> = {
  readonly cell: CellAddress<TRowId, TColumnId>;
  readonly previousValue: unknown;
  readonly value: unknown;
};

type HistoryOperation<TRowId, TColumnId> = {
  readonly id: number;
  readonly type: 'edit' | 'paste' | 'cut';
  readonly changes: readonly HistoryCellChange<TRowId, TColumnId>[];
};

type HistoryState = {
  readonly enabled: boolean;
  readonly limit: number;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly undoDepth: number;
  readonly redoDepth: number;
};

type HistoryApplyResult<TRowId, TColumnId> =
  | { status: 'undone' | 'redone'; operation: HistoryOperation<...> }
  | { status: 'empty' | 'disabled' | 'editing-active' | 'in-progress' | 'not-configured' }
  | { status: 'conflict'; operation; conflicts }
  | { status: 'invalid-cell'; operation; cell }
  | { status: 'commit-failed'; operation; error };
```

`GridOptions.history` is `{ enabled?: boolean; limit?: number }`. The store exposes
`getCellVersion`, `getHistoryState`, `subscribeHistory`, `undo`, `redo`, and `clearHistory`. The React adapter exposes `DataGrid.clearHistory()` for external invalidation and
`useDataGridHistory`, `DataGridHistoryState`, and `DataGridHistoryOptions`; no Core history
types leak into its public declarations.

## React accessibility types

```ts
type DataGridContainerOptions = {
  readonly rowCount?: number;
  readonly columnCount?: number;
};

type DataGridContainerProps = {
  readonly role: "grid";
  readonly ref: (element: HTMLElement | null) => void;
  readonly tabIndex: -1;
  readonly "aria-rowcount"?: number;
  readonly "aria-colcount"?: number;
};

type DataGridRowOptions = { readonly rowIndex?: number };
type DataGridRowProps = {
  readonly role: "row";
  readonly "aria-rowindex"?: number;
};

type DataGridColumnHeaderOptions = { readonly columnIndex?: number };
type DataGridColumnHeaderProps = {
  readonly role: "columnheader";
  readonly "aria-colindex"?: number;
};

type DataGridEditorA11y = {
  readonly editorProps: {
    readonly "aria-invalid": boolean;
    readonly "aria-busy"?: true;
    readonly "aria-describedby"?: string;
  };
  readonly errorProps: {
    readonly id: string;
    readonly role: "alert";
  } | null;
};
```

- `DataGridCellProps` includes a stable `id` generated by React `useId`.
- Counts and indices are omitted unless the app supplies valid values; no values are
  invented.
- `DataGridEditorProps.a11y` is the only editor accessibility binding; labels and messages
  remain app/editor-owned.
- `aria-activedescendant` is not part of the public contract; the focus model uses real DOM
  focus and roving `tabIndex`.

## Interaction state

```ts
type GridSelectionState<TRowId, TColumnId> = {
  readonly activeCell: CellAddress<TRowId, TColumnId> | null;
  readonly selectedCell: CellAddress<TRowId, TColumnId> | null;
  readonly range: CellRange<TRowId, TColumnId> | null;
};

type GridState<TRow, TRowId, TColumnId> = {
  readonly rows: readonly TRow[];
  readonly columns: readonly GridColumn<TRow, TColumnId>[];
  readonly activeCell: CellAddress<TRowId, TColumnId> | null;
  readonly selectedCell: CellAddress<TRowId, TColumnId> | null;
  readonly range: CellRange<TRowId, TColumnId> | null;
  readonly editing: EditingSession<TRowId, TColumnId> | null;
  readonly version: number;
};
```

State is readonly by contract. Changes produce new references only for changed slices.
`version` increments once per changed transaction.

## Editing session

```ts
type EditingStatus = "editing" | "validating" | "committing";

type EditError = {
  readonly phase: "validation" | "commit";
  readonly cause: unknown;
};

type EditingSession<TRowId, TColumnId> = {
  readonly id: EditingSessionId;
  readonly cell: CellAddress<TRowId, TColumnId>;
  readonly initialValue: CellValue;
  readonly draftValue: CellValue;
  readonly revision: number;
  readonly status: EditingStatus;
  readonly error: EditError | null;
};
```

- `initialValue` is captured at session start.
- `draftValue` starts equal to `initialValue`.
- `revision` increments only on accepted draft changes.
- `error` records validation/commit failures and is cleared on later draft/status changes.
- The session has no `editorId`; the React adapter resolves the editor component from its
  column definition by `columnId`.

Value semantics are `Object.is`: primitives by value, `NaN` equals `NaN`, `-0` differs from
`0`, objects by reference. No deep cloning or structural comparison is performed.

## Store

```ts
type GridNavigationOrder<TRowId, TColumnId> = {
  readonly rowIds: readonly TRowId[];
  readonly columnIds: readonly TColumnId[];
};

type GridStore<TRow, TRowId, TColumnId> = {
  getState(): GridState<TRow, TRowId, TColumnId>;
  getSelectionState(): GridSelectionState<TRowId, TColumnId>;
  getNavigationOrder(): GridNavigationOrder<TRowId, TColumnId>;
  setActiveCell(cell: CellAddress<TRowId, TColumnId> | null): void;
  setSelectedCell(cell: CellAddress<TRowId, TColumnId> | null): void;
  selectCell(cell: CellAddress<TRowId, TColumnId> | null): void;
  clearSelection(): void;
  beginEdit(
    cell: CellAddress<TRowId, TColumnId>,
    options?: BeginEditOptions,
  ): StartEditingResult<TRowId, TColumnId>;
  updateDraft(
    sessionId: EditingSessionId,
    value: CellValue,
  ): UpdateDraftResult<TRowId, TColumnId>;
  commitEdit(sessionId: EditingSessionId): Promise<
    CommitResult<TRowId, TColumnId>
  >;
  cancelEdit(
    sessionId: EditingSessionId,
  ): CancelEditResult<TRowId, TColumnId>;
  subscribe(listener: (state: GridState<...>) => void): () => void;
  subscribeCell(
    address: CellAddress<TRowId, TColumnId>,
    listener: () => void,
  ): () => void;
  dispose(): void;
};
```

- `getState()`, `getSelectionState()`, and `getNavigationOrder()` return stable cached
  snapshots between changes.
- Selection setters, `selectCell`, and `clearSelection` throw while editing.
- `selectCell` atomically sets active and selected; keyboard navigation uses it.
- `beginEdit` accepts an optional `initialDraftValue` for atomic printable type-to-edit and
  returns `started`, `session-active`, or `invalid-cell`.
- `updateDraft` returns `updated`, `unchanged`, `invalid-session`, or
  `commit-in-progress`.
- `commitEdit` returns a discriminated `CommitResult`.
- `cancelEdit` returns `cancelled`, `invalid-session`, or `commit-in-progress`.
- `subscribeCell` receives no payload; subscribers read the current snapshot.
- Duplicate row/column IDs and invalid selection/subscription addresses are rejected.
- No-op updates do not notify and do not increment `version`.
- Re-entrant selection commands are deferred; editing commands reject during notification.
- `dispose()` clears listeners and rejects further updates/subscriptions.

## Validation and commit callbacks

```ts
type EditContext<TRow, TRowId, TColumnId> = {
  readonly sessionId: EditingSessionId;
  readonly cell: CellAddress<TRowId, TColumnId>;
  readonly row: TRow;
  readonly column: GridColumn<TRow, TColumnId>;
  readonly previousValue: CellValue;
  readonly value: CellValue;
};

type EditValidationResult =
  | { readonly valid: true }
  | { readonly valid: false; readonly error: unknown };

type EditValidator<TRow, TRowId, TColumnId> = (
  context: EditContext<TRow, TRowId, TColumnId>,
) => EditValidationResult | Promise<EditValidationResult>;

type EditCommitHandler<TRow, TRowId, TColumnId> = (
  context: EditContext<TRow, TRowId, TColumnId>,
) => void | Promise<void>;
```

- Validation runs only on a real value change, before commit orchestration.
- The context is frozen and includes the row and column definition.
- A thrown/rejected validator is a validation failure.
- Commit orchestration runs only after validation passes and while status is `committing`.
- The core never mutates application data.

## Editing results

```ts
type StartEditingResult<TRowId, TColumnId> =
  | { readonly status: 'started'; readonly session: EditingSession<...> }
  | { readonly status: 'session-active'; readonly session: EditingSession<...> }
  | { readonly status: 'invalid-cell'; readonly cell: CellAddress<...> };

type UpdateDraftResult<TRowId, TColumnId> =
  | { readonly status: 'updated'; readonly session: EditingSession<...> }
  | { readonly status: 'unchanged'; readonly session: EditingSession<...> }
  | { readonly status: 'invalid-session'; readonly sessionId: EditingSessionId }
  | { readonly status: 'commit-in-progress'; readonly session: EditingSession<...> };

type CommitResult<TRowId, TColumnId> =
  | { readonly status: 'committed'; readonly change: EditChange<...> }
  | { readonly status: 'unchanged'; readonly sessionId: ...; readonly cell: ... }
  | { readonly status: 'validation-failed'; readonly sessionId: ...; readonly cell: ...; readonly error: unknown }
  | { readonly status: 'commit-failed'; readonly sessionId: ...; readonly cell: ...; readonly error: unknown }
  | { readonly status: 'invalid-session'; readonly sessionId: ... }
  | { readonly status: 'superseded'; readonly sessionId: ...; readonly cell: ... }
  | { readonly status: 'commit-in-progress'; readonly sessionId: ...; readonly cell: ...; readonly sessionStatus: 'validating' | 'committing' };

type CancelEditResult<TRowId, TColumnId> =
  | { readonly status: 'cancelled'; readonly sessionId: ...; readonly cell: ... }
  | { readonly status: 'invalid-session'; readonly sessionId: ... }
  | { readonly status: 'commit-in-progress'; readonly sessionId: ...; readonly cell: ... };
```

`superseded` is the editing engine's extension for a draft change during async validation. It is not
a failure of the session; the session remains editable with the newer draft.

## Keyboard contracts

```ts
type KeyboardInput = {
  readonly key: string;
  readonly shiftKey: boolean;
  readonly ctrlKey: boolean;
  readonly altKey: boolean;
  readonly metaKey: boolean;
  readonly isPrintable: boolean;
  readonly isComposing: boolean;
  readonly editorClaimsKey: boolean;
};

type KeyboardResult<TRowId, TColumnId> =
  | { status: 'ignored'; reason: 'composing' | 'editor-owned' | 'modifier' | 'unsupported' }
  | { status: 'noop'; reason: 'no-active-cell' | 'editing-active' | 'no-active-session' | 'invalid-cell' | 'commit-in-progress' }
  | { status: 'navigated'; navigation: KeyboardNavigation<...> }
  | { status: 'range-extended'; range: ResolvedCellRange<...> | null; navigation: KeyboardNavigation<...> }
  | { status: 'edit-started'; session: EditingSession<...>; initialCharacter: string | null }
  | { status: 'edit-cancelled'; sessionId: EditingSessionId; cell: CellAddress<...> }
  | { status: 'commit-completed'; commit: CommitResult<...>; navigation: KeyboardNavigation<...> }
  | { status: 'commit-blocked'; commit: CommitResult<...> };

type KeyboardNavigation<TRowId, TColumnId> =
  | { status: 'moved'; from: CellAddress<...>; to: CellAddress<...>; direction: NavigationDirection }
  | { status: 'clamped'; cell: CellAddress<...>; direction: NavigationDirection }
  | { status: 'unavailable'; cell: CellAddress<...>; direction: NavigationDirection };
```

See [`keyboard-interaction.md`](keyboard-interaction.md) for precedence, boundaries, Enter
behavior, editor ownership, and IME policy.

## Change event

```ts
type EditChange<TRowId, TColumnId> = {
  readonly type: "edit-committed";
  readonly sessionId: EditingSessionId;
  readonly cell: CellAddress<TRowId, TColumnId>;
  readonly previousValue: CellValue;
  readonly value: CellValue;
};
```

- Frozen and returned only in the `committed` result.
- No event bus; the application persists the change.
- No change event for unchanged, validation-failed, commit-failed, invalid-session,
  superseded, or commit-in-progress outcomes.

## Public and internal boundary

The core package is private and source-only. Core internal types are not public adapter
types. Public adapter declaration files must not contain imports from
`@zealamic/data-grid-core` or relative paths into `packages/core`.

The React adapter uses both approved strategies and now includes optional virtualization
integration types:

- adapter-owned public types (`DataGrid`, `DataGridCellAddress`, `DataGridState`,
  `DataGridEditingSession`, result/session/editor types) mapped to internal Core types at
  the wrapper boundary,
- bundled declarations via API Extractor so the package publishes one `dist/index.d.ts`.

The public adapter state intentionally exposes only `activeCell`, `selectedCell`, `range`,
`editing`, and `version`; it does not re-export the Core state's `rows`/`columns` shape. The
public `DataGrid` instance exposes the application-owned `rows`/`columns` references
separately.

Build check:

```bash
grep -R "@zealamic/data-grid-core" packages/react/dist --include='*.d.ts'
```

No matches are allowed. The built JavaScript and packed tarball were also verified to load
without installing the private Core package.

## Type conventions

- Prefer `type` over `interface`.
- Use `import type` for type-only imports.
- Use `readonly` for state, options, editing sessions, results, and event payloads.
- Avoid `any`; use `unknown` plus narrowing at adapter boundaries.
- Avoid generic parameters that do not appear in the API or improve inference.
- Do not type cell values as a single global generic until an editor needs it.
- Do not model IDs as `string` solely to simplify React keys.
- Keep internal brands and implementation types out of public declarations.
