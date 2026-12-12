# Technical Specification — Zealakit Data Grid (Zealagrid)

## 1. Layered Architecture & Dependency Rules

### 1.1 Package Topology

Zealakit Data Grid enforces a strict one-way dependency flow (`core → dom → adapters`):

```text
@zealakit/datagrid (private, DOM-free, framework-agnostic)
          │
          ▼
@zealakit/datagrid-dom (private, framework-free DOM runtime, focus, TanStack interop, conformance)
          │
          ├──▶ @zealakit/datagrid-react (public v1.0.0-beta.1; peer: react, react-dom, @zealakit/ui-engine)
          ├──▶ @zealakit/datagrid-vue (Vue 3 adapter; conformance-tested)
          ├──▶ @zealakit/datagrid-svelte (Svelte 5 adapter; conformance-tested)
          └──▶ @zealakit/datagrid-vanilla (Vanilla DOM adapter; conformance-tested)
```

| Package | Path | Visibility | Role & Build |
| --- | --- | --- | --- |
| `@zealakit/datagrid` | [`packages/core`](../../../packages/core/package.json) | `private: true` | Pure TypeScript engine across 18 subpath-exported domain folders (`tsc -p tsconfig.build.json`, `"sideEffects": false`). |
| `@zealakit/datagrid-dom` | [`packages/dom`](../../../packages/dom/package.json) | `private: true` | Framework-free runtime (`clipboard`, `diagnostics`, `fill`, `grid`, `interaction`, `keyboard`, `selection`, `server`, `shared`, `sizing`, `state`, `tanstack`, `types`) + shared adapter conformance suite (`packages/dom/tests/conformance`). |
| `@zealakit/datagrid-react` | [`packages/react`](../../../packages/react/package.json) | Public (`1.0.0-beta.1`) | Primary React adapter. `core` and `dom` are `devDependencies` vendored into `dist/vendor/{core,dom}` at pack time. |
| `@zealakit/datagrid-vue` / `-svelte` / `-vanilla` | `packages/{vue,svelte,vanilla}` | See Section 6 | Sibling adapters sharing `dom` and passing `packages/dom/tests/conformance`. |

### 1.2 Domain DAG (`scripts/check-domains.ts`)

`pnpm check:domains` parses static and dynamic `import`/`export` edges in `packages/core/src` and `packages/react/src` and exits non-zero on any disallowed cross-folder dependency:

- **Core (`packages/core/src/*`)**:
  - `foundation` → `[]`
  - `view` → `["foundation"]`
  - `store`, `headers` → `["foundation", "view"]`
  - `sizing`, `selection` → `["foundation", "view", "store"]`
  - `editing`, `modules` → `["foundation", "view", "store", "selection"]` (note: `modules` omits `selection`, uses `["foundation", "view", "store", "editing"]`)
  - `history` → `["foundation", "view", "store", "editing"]`
  - `clipboard` → `["foundation", "view", "store", "selection", "editing"]`
  - `keyboard` → `["foundation", "view", "selection", "editing"]`
  - `fill` → `["foundation", "view", "store", "editing", "clipboard"]`
  - `serialization` → `["foundation", "clipboard"]`
  - `row-model`, `columns`, `rows` → `["foundation", "view", "modules"]`
  - `data-source` → `["foundation", "row-model"]`
  - `grid` → `["foundation", "view", "store", "headers", "sizing", "selection", "editing", "history", "clipboard", "keyboard", "modules", "fill"]`
- **React (`packages/react/src/*`)**:
  - `types` → `[]`
  - `shared` → `["types"]`
  - `state` → `["types", "shared"]`
  - Domain folders (`a11y`, `headers`, `sizing`, `selection`, `editing`, `history`, `announcements`) → `["types", "shared", "state"]`
  - Composite folders (`keyboard`, `clipboard`, `frozen-layout`, `server`, `layout`, `data-export`) → `lowerLayers` + `domainFolders`; `context-menu` additionally allows `"clipboard"`, `"history"`.
  - `grid` → all folders above; `components/base` → all folders + `"grid"`; `components/prebuilt` → all folders + `"grid"` + `"components/base"`.
  - Implementation modules must import direct modules, **never** the root barrel (`packages/react/src/index.ts`).

### 1.3 Package Isolation (`scripts/check-isolation.mjs`)

Enforces **Rule X36**: scans all repository files (excluding `node_modules`, `dist`, `build`, `coverage`, `artifacts`, `.next`, `.svelte-kit`, `README*`, `CHANGELOG*`, lockfiles, and `plans/docs/_plans` markdown) while following symlinks. Fails if any `@zealakit/<other-component>` or relative sibling path (`../<other-component>`) appears for `overlay`, `disclosure`, `omniselect`, `chrono`, `notice`, `pattern-input`, `treeview`, or `quill`. Only `@zealakit/ui-engine` is shared.

### 1.4 `@zealakit/ui-engine` Integration Points

`@zealakit/ui-engine` (`^1.0.0-beta.1`) is used strictly for page-level coordination, never visual styling:

| Primitive | React Call Sites | Sibling Adapter Call Sites | Behavior & Contract |
| --- | --- | --- | --- |
| `announce` | [`packages/react/src/announcements/announcements.ts`](../../../packages/react/src/announcements/announcements.ts), [`packages/react/src/components/prebuilt/view/prebuilt-row-model-ui.tsx`](../../../packages/react/src/components/prebuilt/view/prebuilt-row-model-ui.tsx) | `vue/src/composables-extra.ts`, `svelte/src/readers-extra.ts`, `vanilla/src/attach.ts` | Pushes formatted grid/pager messages (`active-cell`, `range`, `edit-start`, `edit-end`, `edit-validation-failed`, `clipboard`, `clear`, `history`) to the engine's page-wide live region. `useDataGridAnnouncements` returns `{ announce }` only (no rendered region element). |
| `createLayer` | [`packages/react/src/components/base/data-grid-editor.tsx`](../../../packages/react/src/components/base/data-grid-editor.tsx), [`packages/react/src/components/prebuilt/view/prebuilt-context-menu.tsx`](../../../packages/react/src/components/prebuilt/view/prebuilt-context-menu.tsx) | `vue/src/components.ts`, `svelte/src/components/DataGridEditor.svelte`, `vanilla/src/attach.ts` | Registers active `DataGridEditor` and `PrebuiltContextMenu` in the engine's layer stack so `Escape` closes top overlays (e.g., dropdowns) before cancelling the edit or closing an enclosing dialog. Custom editors call `preventDefault()` to retain `Escape`. |

---

## 2. Public API Contract (`packages/react/src/index.ts` & Types)

- **Single Entry Point**: `package.json` defines `exports["."] = { types: "./dist/index.d.ts", import: "./dist/index.js", default: "./dist/index.js" }` (`scripts/validate-package.ts` rejects any subpath exports or `export * from` wildcards).
- **Three Progressive Layers**:
  1. **Hooks & Functions**: `createDataGrid`, state/subscription hooks (`useDataGridState`, `useDataGridView`, `useDataGridSelection`, `useDataGridRange`, `useDataGridRangeSelection`, `useDataGridEditing`, `useDataGridCell`, `useDataGridRowIds`, `useDataGridColumnIds`, `useDataGridModule`), interaction hooks (`useDataGridKeyboard`, `useDataGridClipboard`, `useDataGridHistory`, `useDataGridEditInteraction`, `useDataGridEditorFocusTarget`, `useDataGridEditorKeyboard`, `useDataGridContextMenu`, `useDataGridAnnouncements`), sizing/layout/virtualization (`useDataGridSizing`, `useDataGridColumnResize`, `useDataGridRowResize`, `useDataGridFrozenLayout`, `useDataGridVirtualizer`, `useDataGridAutoScroll`, `DATA_GRID_DEFAULT_MAX_SCROLL_SIZE`), row/column modules (`sorting`, `filtering`, `search`, `grouping`, `tree`, `pagination`, `columnLayout`, `rows`, plus hooks, prop helpers, predicates, `flattenSubRows`), fill (`getDataGridFillHandleProps`, `useDataGridFillPreview`, `useDataGridCellError`), server (`useDataGridLoading`, `useDataGridPendingWrites`), persistence/export (`getDataGridLayoutState`, `setDataGridLayoutState`, `useDataGridLayoutState`, `exportDataGridCsv`, `exportDataGridCsvChunks`, `importDataGridCsv`, `getDataGridExportMatrix`, `getDataGridPrintModel`, `printDataGrid`, `printModelToHtml`, `useDataGridExport`, `downloadText`), `fromTanStackTable`, result guards (`isDataGridSuccess`, `isDataGridError`, `isDataGridNoop`), and Prebuilt message packs (`dataGridMessagesEn`, `dataGridMessagesVi`, `dataGridMessagesZhCN`).
  2. **Base Components**: `Grid`, `GridHeader`, `GridHeaderRow`, `GridColumnHeader`, `GridSelectableColumnHeader`, `GridCornerHeader`, `GridBody`, `GridRow`, `GridRowHeader`, `GridCell`, `GridColumnResizeHandle`, `GridRowResizeHandle`, `GridEditor`, `DataGridEditor`.
  3. **Prebuilt Components**: `DataGrid` (exports both component value and `DataGrid<TRow, TRowId, TColumnId>` instance type).

### 2.1 Prebuilt `<DataGrid>` Modes & Customization

`DataGrid` ([`data-grid.tsx`](../../../packages/react/src/components/prebuilt/data-grid.tsx), [`props-types.ts`](../../../packages/react/src/components/prebuilt/props-types.ts)) accepts two mutually exclusive prop shapes:
- **Managed Mode (`DataGridProps`)**: Requires `rows`, `columns`, `getRowId`. Accepts `features`, top-level convenience aliases (`editable`, `clipboard`, `history`), `onCellChange`, `onCellsChange`, `defaultActiveCell`, `editingBehavior`, `contextMenu`, `frozenLayout`, `rowProps`, `getRowHeader`, `onGridReady`, `emptyState`, `messages`.
- **External-Instance Mode (`DataGridExternalProps`)**: Accepts `instance` (`DataGrid<TRow, TRowId, string>`) and presentation-only `DataGridExternalFeatures` (`columnResizing`, `rowResizing`, `rowHeaders`, `filtering`, `grouping`, `columns`, `rowSelection`, `rowDetail`, `pinnedRows`, `rowOperations`, `fillHandle`, `virtualization`, `export`). Mixing `instance` with any managed prop (`rows`, `columns`, `getRowId`, `onCellChange`, `onCellsChange`, `defaultActiveCell`, `editable`, `clipboard`, `history`) throws synchronously at render.

**Customization Surface**:
- **Columns (`DataGridColumnDef` in [`column-types.ts`](../../../packages/react/src/components/prebuilt/columns/column-types.ts))**: `type` (`"text" | "number" | "select" | "date" | "boolean" | "custom"`), `accessorKey` or `getValue`, `formatValue`, custom cell renderers, `editable` (boolean or predicate), `validate`, `clipboardCodec`, `sort`, `filter`, `aggregate`, `fillSeries`, `hideable`, `reorderable`, `flex`.
- **Editors**: `column.component` receives `DataGridColumnEditorProps` (`value`, `initialValue`, `setValue`, `commit`, `cancel`, `registerFocusTarget`, `a11y: { "aria-invalid", "aria-busy", "aria-describedby" }`).
- **Chrome & Menus**: `rowProps`, `getRowHeader`, `emptyState`, `contextMenu.render`, `messages` (`Partial<DataGridMessages>`).
- **Modules**: Declaratively via `features` in Prebuilt or imperatively via `createDataGrid({ modules: [...] })` / `useDataGridModule` in Hooks/Base mode (`GridModule` receives restricted `ModuleKernel`).

### 2.2 Error Codes (`packages/core/src/foundation/errors.ts`) & Result Vocabulary

Core throws `GridError` (or `GridRangeError` for numeric/constraint violations) with stable codes; row/column IDs reside in `error.details`, never in `error.message`:

| Code | Meaning | Primary Throw Sites |
| --- | --- | --- |
| `DG0001` | Duplicate row ID | `store/kernel.ts`, `grid/update-view.ts`, `modules/row-pipeline.ts` |
| `DG0002` | Duplicate column ID | `store/kernel.ts`, `grid/update-view.ts` |
| `DG0003` | Store disposed | `store/kernel.ts` |
| `DG0004` | Command issued during notification pass | `editing/create-editing.ts`, `selection/create-selection.ts`, `grid/runtime-config.ts`, `grid/update-view.ts`, `modules/row-pipeline.ts` |
| `DG0005` | Selection change while an edit session is active | `selection/create-selection.ts` |
| `DG0006` | Cell address does not exist | `view/cell-model.ts` |
| `DG0007` | Unknown row/column/header ID | `sizing/create-sizing.ts`, `selection/create-selection.ts` |
| `DG0008` | Invalid size or size constraint | `sizing/constraints.ts`, `sizing/context.ts` |
| `DG0009` | Invalid header configuration | `headers/header-config.ts` |
| `DG0010` | Duplicate module name | `modules/create-modules.ts` |
| `DG0011` | Two view stages of the same kind (`filter \| sort \| group \| paginate`) | `modules/view-pipeline.ts` |
| `DG0012` | Invalid row patch order | `view/row-patch.ts` |

Command results return discriminated status objects rather than throwing for expected rejections: `committed`, `unchanged`, `validation-failed`, `commit-failed`, `invalid-session`, `superseded`, `commit-in-progress`, `disabled`, `not-configured`, `invalid-*`, `in-progress`, `stale`, `not-editable`, `too-large`, `reorder-blocked-by-sort`.

---

## 3. Core & Adapter Mechanics & Invariants

### 3.1 Store, Identity & Notifications

- **Logical Identity**: Cells are keyed by `{ rowId, columnId }`. `getRowId` must be deterministic per row object so `updateView({ rows })` and `patchRows` can take their `O(replaced rows)` fast path when length, IDs, and order match.
- **Two Version Counters**: `GridState.version` increments on any state snapshot change; `GridState.dataVersion` increments only on view/data mutations (never selection-only changes), preventing selection changes from invalidating clipboard/fill plans.
- **Per-Cell Subscriptions & Range Diffs**: `useDataGridCell` subscribes via `subscribeCell`; range updates compute bit-flag diffs (`inRange`, `isAnchor`, `edges`) in `O(min(observed, changed region))` using linear order-preserving deduplication.
- **Listener Isolation & Re-entrancy**: Listeners run in isolation (`onListenerError`, or `AggregateError` if multiple throw). Re-entrant selection commands drain in the same notification pass; range, edit, view, and capability commands throw `DG0004` if invoked mid-notification.

### 3.2 Editing Lifecycle & Focus Restoration

- **State Machine**: `editing → validating → committing → closed` (`commit-failed` keeps session and draft open). Drafts use `Object.is` equality and never mutate source rows.
- **Async Safety**: Validators and commit handlers receive `{ signal: AbortSignal }`, aborted on dispose, draft supersession, session end, or data change during paste. Stale async results are dropped by checking session ID and draft revision.
- **Focus Management**: `DataGridEditor` mounts only for the active editing cell. Editors register their input via `registerFocusTarget`; virtualized unmount/remount preserves the Core session and refocuses synchronously on remount, while a true unmount falls back to the grid container via microtask only if focus dropped to `document.body`. No commit-on-blur or commit-on-unmount exists.

### 3.3 Row-Model, Column & Row Pipelines

- **Stage Order**: Modules register `ViewStage` hooks executed in canonical order: `filter → sort → group → paginate`, followed by `rows` module's `pin` stage. Stage memoization tracks input identity, model version, and read columns (editing an unsorted column does not re-sort).
- **Editing Pinning**: With `rowModel.deferReorderWhileEditing` (default `true`), an edited row stays pinned at its visual position until the edit closes. `rowModel.selectionOnHide` defaults to `"clamp"` (or `"clear"`).
- **Grouping vs. Tree Mutual Exclusion**: Both `grouping` and `tree` register a `group` stage; installing both throws `DG0011`. `grouping` generates interned `GroupRowId`s (`{ kind, path }`) that are never editable, skipped by cut/paste, and never passed to application row callbacks.
- **Column Layout (`columns` module)**: Owns `{ order, hidden, pinned: { left, right } }`, header `groups`, and `flex` width distribution via `setContainerWidth`. Reordering columns re-derives the view once (`subscribeView`) without firing cell subscribers.
- **Row Features (`rows` module)**: Checked-row selection uses `{ mode: "include" | "exclude", ids }` (O(1) select-all), separate from cell ranges; `detail` panels are excluded from navigation order; `insertRows`/`deleteRows`/`duplicateRows`/`moveRows` plan ops for `commitRowChanges` and maintain a separate conflict-checked `undoRows`/`redoRows` stack (reordering blocks while sorted unless `allowReorderWhileSorted`).

### 3.4 Clipboard, Fill & History

- **Clipboard**: Internal payloads tag cells `{ kind: "value" | "empty" }`; TSV (`strict` / `lenient`) and DOM-free HTML `<table>` (`parseClipboardHtml` / `serializeClipboardHtml` with Excel `x:num`/`x:bool` and Sheets `data-sheets-value`) are supported. `formulaGuard` (`"off" | "prefix-quote" | "strip"`, Prebuilt default `"prefix-quote"`) protects copied string text. Operations exceeding `maxCells` (default `100,000`) fail upfront with `too-large`; paste per-cell validation defaults to `pasteValidationConcurrency = 16`.
- **Grouped Writes (`fill` domain)**: `transaction`, `fill`, and `replace` share one write lock, validation pipeline, and single history operation. Failed writes store per-cell errors readable via `getCellError` / `useDataGridCellError`.
- **History**: Stores affected-cell previous/new deltas (default limit `100`), conflict-checks current values before applying inverse `commitCellChanges` batches, does not revalidate on undo/redo, and moves stacks only after commit resolution. Prebuilt enables `recordCommittedValues: true`.

### 3.5 Prebuilt Managed Instance Lifecycle ([`managed-data-grid.tsx`](../../../packages/react/src/components/prebuilt/managed-data-grid.tsx) & [`features.ts`](../../../packages/react/src/components/prebuilt/features.ts))

- **Runtime-Updatable (No Recreation)**: `selection`, `editing`, `clipboard.{copy,cut,paste}` update via `grid.setCapabilities(...)`; `columnResizing`, `rowResizing`, `rowHeaders`, `virtualization`, `export` are presentation-only.
- **Recreation Trigger (`resolvedFeatures.signature`)**: Changing `history` (enabled/limit), `onCellsChange` presence, `formulaGuard`, `sorting`, `filtering`, `grouping`, `columns`, `rows`, `fillHandle`, `tree`, or `pagination` triggers instance recreation.
- **Deferred Update/Recreation During Active Edits**: If `grid.getState().editing !== null`, view updates (`pendingViewRef`) and recreations (`pendingRecreateRef`) are deferred and flushed via `queueMicrotask` once the edit closes. Recreations preserve `activeCell` and `range` when still valid.
- **Diagnostic**: Changing `columns` array identity across ≥3 consecutive renders with shallow-identical definitions emits a `columns-identity-churn` warning via `warnOnce`.

### 3.6 Virtualization

- `useDataGridVirtualizer` maintains a Fenwick tree over Core row/column sizing, registers `scrollToCell` with the focus manager for off-screen focus recovery, and caps scroll height via `DATA_GRID_DEFAULT_MAX_SCROLL_SIZE`.
- Prebuilt (`PrebuiltGridView`) enables row virtualization automatically when `rows.length > 1000` (`AUTO_VIRTUALIZATION_ROW_THRESHOLD = 1000`, `overscan = 5`, viewport `height = 480`), unless explicitly overridden with `features.virtualization: false | { overscan, height }`.

### 3.7 Server Data-Source (`data-source` domain & `grid.server`)

- **Block Cache & Concurrency**: Loads row ranges in blocks with LRU eviction (pinning the active/editing row's block against eviction). Sort/filter model changes abort in-flight requests (`AbortSignal`), purge cache, and discard stale responses.
- **Placeholder Rows**: Unloaded indices resolve to interned `{ kind: "placeholder", index }` IDs (`grid.server.isPlaceholder(id)`). Placeholders are navigable, never editable, copy as empty, expose `loading`/`data-loading`, and transfer active-cell selection to the loaded row at that index once resolved.
- **Writes & Hard Constraints**: Supports `"optimistic"` per-cell overlays (history records only after the server promise resolves). **Constraints**: `search` queries loaded rows only; unloaded copy yields empty cells; pasting into placeholders fails; `selectAll` uses exclude mode; **calling `updateView({ columns })` in server mode is forbidden** because it overwrites wrapped server accessors.

---

## 4. Build, Vendoring, Verification & Release Pipeline

### 4.1 Build & Pack-Time Vendoring

1. **Unbundled TypeScript Build**: Each package builds with `tsc -p tsconfig.build.json` (replaced Rslib per [`.changeset/tsc-build.md`](../../../.changeset/tsc-build.md)), emitting ESM `.js` and `.d.ts` into `dist/`.
2. **Pack-Time Vendoring ([`scripts/vendor-private-packages.ts`](../../../scripts/vendor-private-packages.ts))**:
   - Unpacks the adapter's `pnpm pack` tarball into a temporary staging directory.
   - Copies `packages/core/dist` → `package/dist/vendor/core` and `packages/dom/dist` → `package/dist/vendor/dom`.
   - Rewrites all quoted `@zealakit/datagrid` and `@zealakit/datagrid-dom` specifiers in `.js`, `.d.ts`, and `.svelte` files to relative paths into `dist/vendor/{core,dom}` (throws if 0 specifiers were rewritten or any non-literal template specifier remains).
   - Strips `@zealakit/datagrid`, `@zealakit/datagrid-dom`, and all `devDependencies` from the packed `package.json`, merges any runtime `dependencies` from `core`/`dom`, and repacks via `npm pack --ignore-scripts`.

### 4.2 Quality, Budget & API Verification Gates

| Script | Source | Enforced Rule / Threshold |
| --- | --- | --- |
| `pnpm api:check` | [`scripts/check-api.ts`](../../../scripts/check-api.ts) | Runs `@microsoft/api-extractor` (`api:rollup` → `packages/react/.api/index.d.ts`) and requires exact byte equality with committed [`packages/react/etc/public-api.d.ts`](../../../packages/react/etc/public-api.d.ts). |
| `pnpm size:check` | [`scripts/check-size.ts`](../../../scripts/check-size.ts), [`scripts/size-budget.json`](../../../scripts/size-budget.json) | Gzipped JS across `packages/{core,dom,react}/dist`: baseline **`170,890` bytes gzip**, **`0.02` (2%) tolerance**, max **`174,307` bytes**. |
| `pnpm validate:package` | [`scripts/validate-package.ts`](../../../scripts/validate-package.ts) | Packs vendored tarball; verifies `dist/vendor/{core,dom}`, zero private specifiers in `.d.ts`/`.js`, external `react`/`react-dom`/`react/jsx-runtime`/`@zealakit/ui-engine`, `exports["."]` only, `sideEffects: false`, prerelease tag alignment, and clean consumer execution. |
| `pnpm validate:tree-shaking` | [`scripts/validate-tree-shaking.ts`](../../../scripts/validate-tree-shaking.ts) | Runs Vite production builds for scenarios `A-minimal-base-components`, `B-hooks-only`, `C-prebuilt-data-grid`, and `D-mixed-api`; asserts unused layers/markers (`DataGrid`, `useDataGridContextMenu`, `useDataGridFrozenLayout`, `useDataGridAnnouncements`, `sorting`, etc.) are dead-code eliminated. |
| `pnpm check:domains` | [`scripts/check-domains.ts`](../../../scripts/check-domains.ts) | Blocks any illegal cross-folder import in `packages/core/src` or `packages/react/src` (Section 1.2). |
| `pnpm check:isolation` | [`scripts/check-isolation.mjs`](../../../scripts/check-isolation.mjs) | Rule X36 cross-component isolation scan (Section 1.3). |
| `pnpm check:html-sinks` | [`scripts/check-html-sinks.ts`](../../../scripts/check-html-sinks.ts) | Blocks `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `dangerouslySetInnerHTML`, `v-html`, `{@html`, `setAttribute("style")`, `style.cssText` across `packages/` and `examples/`. |
| `pnpm check:internal-leak` | [`scripts/check-internal-leak.ts`](../../../scripts/check-internal-leak.ts) | Rejects `/Users/`, `_plans-finish`, and `_plans-init-monitor` in public adapter `src/` and `README.md`. |
| `pnpm check:file-names` | [`scripts/check-file-names.ts`](../../../scripts/check-file-names.ts) | Enforces kebab-case `.ts`/`.tsx`/`.js`/`.mjs`/`.css` filenames (and `PascalCase.svelte` for Svelte). |
| `pnpm check:readmes` | [`scripts/check-readmes.ts`](../../../scripts/check-readmes.ts) | Verifies `README.md` (>50 chars, no `TODO`, mentions package name) and `LICENSE` on public adapters. |
| `pnpm check:local-engine` | [`scripts/check-local-engine.ts`](../../../scripts/check-local-engine.ts) | Checks `@zealakit/ui-engine` placement and forbids `link:`/`file:` specs (see Section 6 for conflict). |
| `pnpm check:engine-usage` | [`scripts/check-engine-usage.ts`](../../../scripts/check-engine-usage.ts) | Checks `@zealakit/ui-engine` imports in required `src/` trees (see Section 6 for `dom` conflict). |
| `pnpm test` / `test:browser` / `test:scripts` | Root [`package.json`](../../../package.json) | Vitest unit/jsdom suite, Vitest browser Playwright suite, Node test runner for `scripts/tests/*.test.ts`. |
| `pnpm compat` / `pnpm bench` | `scripts/compat-matrix.ts`, `benchmarks/` | React/TypeScript compatibility matrix + Core/React benchmarks. |

### 4.3 Changesets & Release Pipeline

- `.changeset/pre.json` is in `"mode": "pre"` with `"tag": "beta"`.
- `pnpm changeset` → `pnpm version-packages` → `pnpm release:check` (`scripts/publish.ts` dry run) → `pnpm release:beta` (`scripts/publish.ts --publish --tag beta`).
- `scripts/publish.ts` verifies prerelease `-beta.N` versions match `.changeset/pre.json`, builds all packages, packs vendored tarballs into `artifacts/`, checks every tarball for required `dist/vendor/{core,dom}` files, forbids `/src/`, `/tests/`, `node_modules/`, `workspace:`, `link:`, and unrewritten `@zealakit/datagrid-{core,dom}` strings before publishing.

---

## 5. Known Limitations, Edge Cases & Open Decisions

- **Open Design Decisions (`AGENTS.md`, `packages/core/README.md`)**:
  - **ADR 0006 (Open)**: Floating editor layer placement (`DataGridEditor` currently renders as a layer-neutral per-cell slot integrated with `createLayer`).
  - **ADR 0007 (Deferred)**: Dedicated TanStack Table adapter (`fromTanStackTable(table).sync()` interop only).
  - **Keyboard & ARIA Trade-offs**: `Tab`/`Shift+Tab` clamp inside the grid by default (`keyboard.tabBehavior: "exit"` is opt-in); no disabled-state ARIA capability model exists.
- **Unverified / Gated Test Coverage**:
  - [`docs/a11y-matrix.md`](../a11y-matrix/a11y-matrix.en-US.md): Manual screen-reader matrix (NVDA, JAWS, VoiceOver macOS/iOS, TalkBack) and IME matrix (Safari/Firefox for Japanese, Simplified Chinese, Korean, Vietnamese Telex) are `not run`.
  - Root [`README.md`](../../../README.md): Manual screen-reader and hydration matrices are incomplete for `v1.0.0-beta.1`.
  - [`packages/react/tests/browser/grid.browser.test.tsx:91`](../../../packages/react/tests/browser/grid.browser.test.tsx#L91): Browser test skipped on non-Chrome user agents (`it.skipIf(!navigator.userAgent.includes("Chrome"))`).
- **Architectural Bottlenecks & Edge Cases**:
  - **View Rebuilds**: Adding/removing/reordering rows in `updateView({ rows })` rebuilds internal maps (the `O(replaced rows)` fast path applies only when row length, IDs, and order are unchanged).
  - **Managed Instance Recreation**: Toggling module-backed `features` or `onCellsChange` identity on `<DataGrid>` tears down and recreates the store (deferred while editing).
  - **Server Mode Partial Cache**: Search covers loaded rows only; unloaded copy yields empty cells; placeholder pasting is blocked; `updateView({ columns })` breaks server accessors.
  - **Synchronous Layout Notifications**: Core emits layout/sizing notifications synchronously, so persistence hooks like `useDataGridLayoutState` should use `debounceMs`.

---

## 6. Discrepancies & Follow-ups

The following mismatches were observed during initial audit and **have been remediated** (multi-adapter `1.0.0-beta.1` policy):

1. **`scripts/check-local-engine.ts` vs. `packages/react/package.json` & `scripts/validate-package.ts`**: `scripts/check-local-engine.ts:22-26` fails if any package puts `@zealakit/ui-engine` in `peerDependencies`, directly contradicting `packages/react/package.json:54`, `.changeset/ui-engine-peer.md`, and `scripts/validate-package.ts:206-210`, which require `"@zealakit/ui-engine": "^1.0.0-beta.1"` in `peerDependencies`. Furthermore, `packages/vue`, `packages/svelte`, and `packages/vanilla` import `@zealakit/ui-engine` in `src/` while listing it only in `devDependencies`.
2. **`scripts/check-engine-usage.ts` vs. `packages/dom/src`**: `scripts/check-engine-usage.ts:5` requires `"dom"` to import `@zealakit/ui-engine`, but `packages/dom/src` contains no `@zealakit/ui-engine` imports.
3. **Vue / Svelte / Vanilla Publishability**: `AGENTS.md` (lines 24, 31, 61) and `.changeset/README.md` describe Vue/Svelte as private/unpublished and state only React is publishable, whereas `packages/{vue,svelte,vanilla}/package.json` declare `"private": false`, `"version": "1.0.0-beta.1"`, and `"publishConfig": { "access": "public" }`; `scripts/validate-package.ts:159-160` asserts Vue and Svelte are publishable; `scripts/publish.ts:8-13` publishes all four adapters; and `artifacts/` holds `1.0.0-beta.1.tgz` tarballs for all four.
4. **Stale Limitations in Root `README.md`**: `README.md:115-118` claims no built-in sorting, filtering, pagination, virtualizer, HTML clipboard, or fill handle, contradicting implemented and exported modules in `packages/react/src/index.ts`.
5. **Undocumented `DG0012` in `packages/core/README.md`**: `packages/core/src/foundation/errors.ts:17` defines `DG0012` (thrown in `packages/core/src/view/row-patch.ts:56,63`), which is omitted from `packages/core/README.md:375-387`.
6. **Incomplete Module Table in `packages/core/README.md`**: `packages/core/README.md:32-45` lists 12 domain folders and omits 6 active folders (`row-model`, `columns`, `rows`, `fill`, `data-source`, `serialization`) present in `packages/core/src/`, `packages/core/package.json`, and `scripts/check-domains.ts`.
7. **Capability-Model Statements in `AGENTS.md` & `packages/core/README.md`**: `AGENTS.md:31-32,211` and `packages/core/README.md:425-426` state no disabled/read-only capability model exists, whereas `capabilities`, `isCellEditable`, `setCapabilities`, and `aria-readonly` are implemented and documented in `packages/core/README.md:77-119` and `packages/react/CHANGELOG.md:38-45` (only a separate `disabled` state/ARIA model is absent).
8. **Deprecated `grid` Alias in `AGENTS.md`**: `AGENTS.md:161-163` mentions a deprecated `grid` alias on Prebuilt `DataGrid`, while `packages/react/src/components/prebuilt/data-grid.tsx` and `props-types.ts` accept only `instance`.
