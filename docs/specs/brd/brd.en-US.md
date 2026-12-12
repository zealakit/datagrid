# Business Requirements Document (BRD) — Zealakit Data Grid (Zealagrid)

## 1. Document Metadata & Release Context

- **Product:** Zealakit Data Grid (`zealakit-datagrid` / Zealagrid)
- **Primary Public Package:** `@zealakit/datagrid-react` (`v1.0.0-beta.1`, MIT license, ESM, `"sideEffects": false`)
- **Vendored Private Packages:** `@zealakit/datagrid`, `@zealakit/datagrid-dom` (vendored into `dist/vendor/{core,dom}` at pack time; never published separately)
- **Sibling Adapter Packages:** `@zealakit/datagrid-vue`, `@zealakit/datagrid-svelte`, `@zealakit/datagrid-vanilla` (see Section 8 on publishability status)
- **Required Peer Dependencies:** `react` (`^18.0.0 || ^19.0.0`), `react-dom` (`^18.0.0 || ^19.0.0`), `@zealakit/ui-engine` (`^1.0.0-beta.1`)
- **Runtime & Workspace Baseline:** Node `>=22.12.0`, `pnpm@12.14.0`, TypeScript-only source (`^7.0.2`)
- **Release Lifecycle Phase:** **Phase 13 — `v1.0.0-beta.1` release-candidate validation** (prerelease mode active in [`.changeset/pre.json`](../../../.changeset/pre.json) with `"tag": "beta"`).

---

## 2. Product Vision & Positioning

Zealakit Data Grid is a **headless-first, spreadsheet-capable React data grid**. The grid owns all spreadsheet interaction mechanics—logical cell identity, selection, range geometry, editing sessions, keyboard navigation, clipboard, fill/replace, undo/redo history, modular row/column pipelines, and virtualization indexing—while application code retains complete ownership of data fetching/mutation, DOM markup, styling/theming, and custom editors.

### Key Positioning Pillars

1. **Progressive Three-Layer API from a Single Entry Point (`@zealakit/datagrid-react`)**
   - **Prebuilt Components (`<DataGrid>`)**: Batteries-included markup/behaviors over declarative `features` (managed mode) or an external `instance` (external mode).
   - **Base Components (`<Grid>`, `<GridHeader>`, `<GridBody>`, `<GridRow>`, `<GridCell>`, `<DataGridEditor>`, etc.)**: Unstyled, ref-forwarding composable primitives that protect managed ARIA and identity attributes while leaving markup/styling to the consumer.
   - **Hooks & Functions (`createDataGrid`, `useDataGrid*`, prop helpers)**: Direct programmatic and `useSyncExternalStore`-backed access to grid state, commands, sizing, clipboard, history, row/column modules, export, and layout persistence.
   - All three layers operate over the **exact same `DataGrid` instance** and can be mixed on the same page or grid without duplicating state.

2. **Minimal, Focused `@zealakit/ui-engine` Integration**
   - `@zealakit/ui-engine` is used strictly for cross-component page infrastructure: page-wide screen-reader live-region announcements (`announce`) and Escape/overlay stack coordination (`createLayer`).
   - `@zealakit/ui-engine` is **not** a styling system, theme provider, or visual component kit for the grid.

3. **First-Class Usability for Human Developers & AI Coding Agents**
   - **For Human Developers:** Zero required subpath imports, TypeScript type inference across column definitions and writers, built-in i18n message packs (`dataGridMessagesEn`, `dataGridMessagesVi`, `dataGridMessagesZhCN`), and runtime dev diagnostics (e.g., `columns-identity-churn` warning).
   - **For AI Coding Agents:** Deterministic state invariants, explicit error codes (`DG0001`–`DG0012`), clear forbidden call patterns, and non-ambiguous boundary rules enforced by automated repo scripts (`check:domains`, `check:isolation`, `api:check`, `validate:package`, `validate:tree-shaking`).

---

## 3. Target Personas & Core Use Cases

### 3.1 Target Personas

| Persona | Primary Entry Layer | Goals & Key Concerns | Common Pitfalls & Guardrails |
| --- | --- | --- | --- |
| **Rapid-Adoption / Beginner React Developer** | Prebuilt `<DataGrid>` (Managed mode) | Ship an editable or read-only table quickly with sorting, filtering, pagination, or clipboard without wiring state stores manually. | 1) Defining `columns` inline on every render triggers `columns-identity-churn` warnings after 3 renders—memoize `columns` or define outside render.<br>2) Changing capability/module `features` (`history`, `sorting`, `filtering`, etc.) or `onCellsChange` recreates the managed instance.<br>3) Expecting built-in CSS themes—markup/styles remain app-owned.<br>4) Enabling `cut`/`paste`/`history`/`fillHandle` without passing `onCellsChange` silently disables batch writes. |
| **Power / Custom UI Developer** | Base Components (`<Grid*>`) + Hooks (`createDataGrid`, `useDataGrid*`) | Build custom table layouts, bespoke editors (including portals/popovers), external toolbars, frozen/sticky panes, or custom virtualizers sharing one store. | 1) Creating `createDataGrid(...)` inside render—create outside render or in a stable initializer.<br>2) Relying on blur/unmount to auto-commit edits—commits/cancels must be explicit.<br>3) Calling `useDataGridState` inside every cell instead of per-cell `useDataGridCell` causes whole-grid rerenders. |
| **AI Coding Agent** | All 3 layers (respecting `core → dom → react` boundary) | Generate correct, type-safe, accessible integrations without violating Core/Adapter invariants or introducing anti-patterns. | Follow the explicit invariant & forbidden-pattern contract in Section 3.3. |

### 3.2 Primary Business Workflows

1. **Admin & Operational CRUD Tables**
   - Typed columns (`"text" | "number" | "select" | "date" | "boolean" | "custom"`), per-cell editability (`isCellEditable`), sync/async field validation (`validate`), explicit commit/cancel lifecycle, row checkbox selection (`rows` module with O(1) exclude-mode select-all), and row insert/delete/duplicate/reorder planning via `commitRowChanges`.
2. **Spreadsheet & Bulk Data Entry**
   - Single-cell and rectangular `{ anchor, focus }` range selection (`Shift+Arrow`, `Shift+Click`, pointer drag with optional `useDataGridAutoScroll`, `Shift+Space` row, `Ctrl/Cmd+Space` column, `Ctrl/Cmd+A` all).
   - Browser clipboard copy/cut/paste via TSV and DOM-free HTML `<table>` parsing/serialization, tiling paste (`fill: "tile"`), formula-injection protection (`formulaGuard`, defaulting to `"prefix-quote"` in Prebuilt), drag fill handle (`"copy" | "series"`), grouped writes (`transaction`, `fill`, `replace`), `Ctrl/Cmd+Enter` commit-to-range, conflict-checked undo/redo (default limit `100`), and IME/Telex-safe composition handling (`isComposing` + `keyCode === 229`).
3. **Server-Side Block-Cached Data Tables**
   - `data-source` block cache with LRU eviction (never evicting the active or editing row's block), `AbortSignal` cancellation on sort/filter changes, stale-response discard, navigable non-editable placeholder rows (`{ kind: "placeholder", index }`), loading/pending-write hooks (`useDataGridLoading`, `useDataGridPendingWrites`), and optional `"optimistic"` write overlays that commit to history only after server confirmation.
4. **Hierarchical, Grouped & Master-Detail Views**
   - `tree` module (`getParentId`, `flattenSubRows`, `keep-ancestors`/`leaf-only` filter modes, `treegrid` ARIA attributes).
   - `grouping` module (multi-column grouping, built-in aggregates `sum`/`avg`/`min`/`max`/`count`/`countDistinct` or custom aggregate functions, optional group footer, synthetic `GroupRowId`s).
   - `rowDetail` expandable panels and sticky top/bottom `pinnedRows`.

### 3.3 AI Coding Agent Golden Rules & Forbidden Patterns

- **Never** import `@zealakit/datagrid` or `@zealakit/datagrid-dom` directly in consumer/app code; import exclusively from `@zealakit/datagrid-react`.
- **Never** mutate source rows inside an editor draft; drafts live only in the Core editing session until `commitEdit` / `commitCellChanges` succeeds.
- **Never** pass both `instance` and managed props (`rows`, `columns`, `getRowId`, `onCellChange`, `onCellsChange`, `defaultActiveCell`, `editable`, `clipboard`, `history`) to `<DataGrid>` (throws synchronously in `packages/react/src/components/prebuilt/data-grid.tsx`).
- **Never** combine `grouping` and `tree` modules on the same grid (both register a `group` view stage and throw `DG0011`).
- **Never** call `updateView({ columns })` when using a server `dataSource` (drops wrapped server accessors).
- **Never** issue selection/range/edit/view/capability commands inside a synchronous store notification pass (`DG0004`, except deferred re-entrant selection commands).
- **Never** change selection or range while an editing session is active (`DG0005`).

---

## 4. Functional Requirements

| Area | Requirement Summary | Grounded Implementation / API |
| --- | --- | --- |
| **Logical Identity** | Every cell is addressed by `{ rowId, columnId }` derived from `getRowId` and column IDs, never array indices. Duplicate row/column IDs must fail atomically (`DG0001`, `DG0002`). | `packages/core/src/foundation/`, `packages/core/src/store/kernel.ts` |
| **Selection & Ranges** | Single active cell, single selected cell, and single `{ anchor, focus }` range; capability-gated (`selectable`, `rangeSelectable`); `Shift+Arrow`, `Shift+Click`, pointer drag, `Home`/`End`, `PageUp`/`PageDown`, `Ctrl/Cmd+Arrows`. | `packages/core/src/selection/`, `useDataGridSelection`, `useDataGridRange`, `useDataGridRangeSelection` |
| **Editing Lifecycle** | Drafts isolate uncommitted input (`Object.is` equality); validation precedes commit; no commit on blur/unmount/scroll; async validation/commit results are guarded by session ID, draft revision, and `AbortSignal`. Virtualized unmount/remount preserves the session and restores editor focus. | `packages/core/src/editing/`, `DataGridEditor`, `useDataGridEditing`, `useDataGridEditorFocusTarget` |
| **Capabilities & Permissions** | Grid-level (`editable`, `selectable`, `rangeSelectable`, `clipboard.{copy,cut,paste}`) and per-cell (`isCellEditable`) gating. Runtime updates via `setCapabilities` / `setCellEditabilityResolver`; disabling `editable` cancels active edits; read-only targets emit `aria-readonly`. | `packages/core/src/grid/runtime-config.ts`, `packages/core/src/view/` |
| **Row-Model & Column Pipeline** | Canonical stage order: `filter → sort → group → paginate` (+ final `pin` stage in `rows`). Edited rows pin in place until edit ends (`deferReorderWhileEditing`, default `true`). Column module manages visibility, order, left/right pinning, multi-level header groups, and `flex` widths (`setContainerWidth`). | `packages/core/src/modules/`, `packages/core/src/row-model/`, `packages/core/src/columns/`, `packages/core/src/rows/` |
| **Clipboard, Fill & History** | TSV + HTML `<table>` clipboard, tiling paste, per-column `clipboardCodec`, `formulaGuard` (`"off" \| "prefix-quote" \| "strip"`), fill handle (`"copy" \| "series"`), grouped writes (`transaction`/`fill`/`replace`), and conflict-checked in-memory undo/redo (default limit `100`). | `packages/core/src/clipboard/`, `packages/core/src/fill/`, `packages/core/src/history/` |
| **Virtualization** | Fenwick-tree size index over Core sizing (`useDataGridVirtualizer`) + `useDataGridAutoScroll`. Prebuilt automatically enables row virtualization when `rows.length > 1000` (`AUTO_VIRTUALIZATION_ROW_THRESHOLD = 1000`), with default `480px` viewport height and `5`-row overscan. | `packages/react/src/virtualization/`, `packages/react/src/components/prebuilt/features.ts` |
| **Serialization & Interop** | RFC 4180 CSV export, chunked CSV export (async-generator/chunked over server blocks), CSV import via `pasteText`, export matrix (`getDataGridExportMatrix`), print model/HTML (`printDataGrid`), sanitized layout persistence (`sanitizeLayoutState` + `useDataGridLayoutState`), and TanStack Table interop (`fromTanStackTable`). | `packages/core/src/serialization/`, `packages/react/src/data-export/`, `packages/react/src/layout/`, `packages/react/src/tanstack/` |
| **Accessibility & i18n** | Real DOM focus + roving `tabIndex` (no `aria-activedescendant`), container `tabIndex=-1` fallback, RTL horizontal arrow mirroring (`direction: "auto"`), `tabBehavior` (`"navigate"` default vs `"exit"`), `@zealakit/ui-engine` live-region announcements & layer stack, and EN/VI/zh-CN Prebuilt message packs. | `packages/react/src/a11y/`, `packages/react/src/announcements/`, `packages/react/src/components/prebuilt/messages/` |

---

## 5. Non-Functional Requirements

1. **Rendering & Algorithmic Performance**
   - Granular cell subscriptions via `useSyncExternalStore` + `subscribeCell`: single-cell data edits, pastes, cuts, and undos rerender only affected cells; draft-only updates do not rerender non-editing cells.
   - Bit-flag range diffing (`inRange`, `isAnchor`, `edges`) runs in `O(min(observed, changed region))`.
   - `updateView({ rows })` and `patchRows` take an `O(replaced rows)` fast path when length, IDs, and order match.
   - Clipboard copy/cut/paste enforce `maxCells` (default `100,000`) upfront; paste per-cell validation uses bounded concurrency (`pasteValidationConcurrency`, default `16`).
2. **Bundle Size & Tree-Shaking**
   - Combined gzipped size of all `.js` files across `packages/{core,dom,react}/dist` must remain within **`170,890` bytes gzip ± 2%** (**`174,307` bytes max** per `scripts/size-budget.json` and `scripts/check-size.ts`).
   - Package must maintain `"sideEffects": false` and pass Vite production tree-shaking verification across Hooks-only, Base-only, Prebuilt-only, and Mixed-API bundles (`scripts/validate-tree-shaking.ts`).
3. **Security & Safe DOM Boundaries**
   - Copied/cut spreadsheet text supports `formulaGuard` (Prebuilt defaults to `"prefix-quote"`) to neutralize leading `=`, `+`, `-`, `@`, `\t`, `\r` characters on string values while preserving numeric types.
   - Zero HTML injection sinks across `packages/` and `examples/`: `scripts/check-html-sinks.ts` blocks `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `dangerouslySetInnerHTML`, `v-html`, `{@html`, `setAttribute("style")`, and `style.cssText`.
   - `GridError` / `GridRangeError` messages never embed row or column IDs (`details` carries structured IDs).
   - `sanitizeLayoutState` never throws on untrusted JSON, drops prototype-pollution keys (`__proto__`), and caps layout payload sizes.
4. **Architecture, Isolation & Portability**
   - Strict domain DAG enforced by `scripts/check-domains.ts`.
   - Cross-component isolation (Rule X36) enforced by `scripts/check-isolation.mjs` (no references to sibling `@zealakit/*` components other than `@zealakit/ui-engine`).
   - Internal workspace path leaks blocked by `scripts/check-internal-leak.ts`.
   - Kebab-case source filenames enforced by `scripts/check-file-names.ts`.
   - External peer dependencies (`react`, `react-dom`, `@zealakit/ui-engine`) must never be bundled into `dist/`.

---

## 6. Release Scope (`v1.0.0-beta.1`) vs. Deferred Scope

| In Scope (`v1.0.0-beta.1`) | Explicitly Deferred / Out of Scope |
| --- | --- |
| `@zealakit/datagrid-react` three-layer public API + vendored `core` & `dom` | Publishing `@zealakit/datagrid-vue` / `@zealakit/datagrid-svelte` (per `AGENTS.md` / `.changeset/README.md`; see Section 8) |
| TSV clipboard + DOM-free HTML `<table>` subset (`parseClipboardHtml` / `serializeClipboardHtml`) | Rich/Excel-only binary/XML clipboard formats; built-in XLSX file writer (apps use `getDataGridExportMatrix`) |
| Single rectangular range `{ anchor, focus }` | Multi-range / disjoint range selection |
| In-memory operation history (limit `100`), conflict-checked | Collaborative, persistent, or time-travel history |
| Per-cell `DataGridEditor` slot + `createLayer` integration | Final floating editor layer placement decision (ADR 0006 remains Open) |
| Editability & capability model (`editable`, `selectable`, `rangeSelectable`, `isCellEditable`, `aria-readonly`) | Separate disabled-state ARIA capability model |
| `fromTanStackTable` interop helper | Full dedicated TanStack Table adapter (ADR 0007 Deferred) |
| Modular `sorting`, `filtering`, `search`, `grouping`, `tree`, `pagination`, `columns`, `rows`, `fill`, `data-source` | `crossPageNavigation: "turn-page"`, sorting groups by aggregate, pinned group footer, data-aware jump-to-non-empty-cell |

---

## 7. Acceptance Criteria & Phase 13 Release Readiness

### 7.1 Automated Release Gates

All checks in root [`package.json`](../../../package.json) must pass before release:
1. **`pnpm check`**: Runs `pnpm build`, `pnpm typecheck`, `pnpm test` (Vitest unit/jsdom suite), `pnpm check:isolation`, `pnpm test:scripts`, `pnpm lint` (`oxlint`), `pnpm format:check` (`oxfmt`), `pnpm check:domains`, `pnpm validate:package`, `pnpm api:check` (`@microsoft/api-extractor` vs `packages/react/etc/public-api.d.ts`), `pnpm size:check`, `pnpm readme:check`, `pnpm check:local-engine`, `pnpm check:html-sinks`, `pnpm check:engine-usage`, `pnpm check:internal-leak`, and `pnpm check:file-names`.
2. **Additional RC Gates**: `pnpm validate:tree-shaking` (Vite DCE verification), `pnpm test:browser` (Vitest browser + Playwright), `pnpm compat` (React/TypeScript compatibility matrix), `pnpm bench` (core + React benchmarks), and `pnpm release:check` (tarball & manifest validation in `scripts/publish.ts`).

### 7.2 Known Phase 13 Gaps & Trade-offs

- **Manual Screen-Reader & IME Matrix Unrun:** [`docs/specs/a11y-matrix/a11y-matrix.en-US.md`](../a11y-matrix/a11y-matrix.en-US.md) lists NVDA, JAWS, VoiceOver (macOS/iOS), TalkBack, and Safari/Firefox CJK + Vietnamese Telex IME scenarios with status `not run`.
- **Hydration Matrix Incomplete:** Root [`README.md`](../../../README.md) documents that manual screen-reader and SSR hydration matrices are not complete for `v1.0.0-beta.1`.
- **Chrome-Gated Browser Test:** `packages/react/tests/browser/grid.browser.test.tsx:91` uses `it.skipIf(!navigator.userAgent.includes("Chrome"))`.
- **Keyboard & Pointer Trade-offs:** `Tab`/`Shift+Tab` clamp inside the grid by default (`tabBehavior: "exit"` is opt-in); pointer-drag auto-scroll is opt-in via `useDataGridAutoScroll`.

---

## 8. Discrepancies & Follow-ups

The following mismatches were observed during initial audit and **have been remediated** (multi-adapter `1.0.0-beta.1` policy):

1. **`scripts/check-local-engine.ts` vs. `packages/react/package.json` & `scripts/validate-package.ts`**: `scripts/check-local-engine.ts:22-26` fails if any package lists `@zealakit/ui-engine` in `peerDependencies`, directly contradicting `packages/react/package.json:54`, `.changeset/ui-engine-peer.md`, and `scripts/validate-package.ts:206-210` (which require `@zealakit/ui-engine` in `peerDependencies`). Additionally, `packages/vue`, `packages/svelte`, and `packages/vanilla` import `@zealakit/ui-engine` in `src/` yet list it only in `devDependencies`, not `peerDependencies`.
2. **`scripts/check-engine-usage.ts` requires `@zealakit/ui-engine` in `packages/dom/src`**: `scripts/check-engine-usage.ts:5` includes `"dom"` in `REQUIRED_PACKAGES`, but `packages/dom/src` contains zero `@zealakit/ui-engine` imports.
3. **Publishability of Vue / Svelte / Vanilla adapters**: `AGENTS.md` (lines 24, 31, 61) and `.changeset/README.md` state only `@zealakit/datagrid-react` is publishable while Vue/Svelte are private/unpublished, whereas `packages/{vue,svelte,vanilla}/package.json` set `"private": false`, `"version": "1.0.0-beta.1"`, and `"publishConfig": { "access": "public" }`; `scripts/validate-package.ts:159-160` asserts Vue and Svelte must be publishable; `scripts/publish.ts:8-13` packages/publishes all four adapters; and `artifacts/` contains `1.0.0-beta.1.tgz` tarballs for all four.
4. **Root `README.md` "Scope and limitations" lags behind implemented features**: `README.md:115-118` states there is no built-in sorting, filtering, pagination, virtualizer, HTML clipboard, or fill handle, whereas all of these are implemented and exported in `packages/react/src/index.ts`.
5. **Error code `DG0012` missing from `packages/core/README.md`**: `packages/core/src/foundation/errors.ts:17` defines `DG0012` (invalid row patch order, thrown in `packages/core/src/view/row-patch.ts:56,63`), but `packages/core/README.md:375-387` stops at `DG0011`.
6. **Module table in `packages/core/README.md` is incomplete**: `packages/core/README.md:32-45` documents 12 domain folders and omits 6 active folders (`row-model`, `columns`, `rows`, `fill`, `data-source`, `serialization`) present in `packages/core/src/`, `packages/core/package.json`, and `scripts/check-domains.ts`.
7. **Capability-model wording in `AGENTS.md` & `packages/core/README.md`**: `AGENTS.md:31-32,211` and `packages/core/README.md:425-426` state no disabled/read-only capability model exists, while `capabilities`, `isCellEditable`, `setCapabilities`, and `aria-readonly` are implemented and documented in `packages/core/README.md:77-119` and `packages/react/CHANGELOG.md:38-45` (only a separate `disabled` state/ARIA model is absent).
8. **Deprecated `grid` prop alias on Prebuilt `DataGrid`**: `AGENTS.md:161-163` mentions a deprecated `grid` alias on `DataGrid`, but `packages/react/src/components/prebuilt/data-grid.tsx` and `props-types.ts` accept only `instance`.
