# Data Grid

A lightweight, headless data grid with cell-level editing, keyboard navigation, focus
integration, and granular reactivity.

> **Status: v1.0.0-beta.1 release candidate validated.** Stable cell identity, immutable grid state,
> single/range selection, editing, clipboard, operation history, performance benchmarks, and
> the React adapter are implemented, documented, and verified from a packed external
> consumer. This phase does not publish; see [release readiness](RELEASE_READINESS.md).

## Three API branches

| API        | Intended use                                                                                                                 |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Functions  | Imperative `createDataGrid` operations and direct control.                                                                   |
| Hooks      | Composable state/subscription access for custom React interfaces.                                                            |
| Components | Declarative headless composition: `Grid`, `GridHeader`, `GridBody`, `GridRow`, `GridCell`, `GridColumnHeader`, `GridEditor`. |

The branches share one Core-backed grid instance. The Components API does not replace the
Functions or Hooks APIs; see the [Components API guide](docs/components-api.md).

## Architecture

The project is a pnpm workspace with a framework-agnostic core and one package per
framework adapter. Adapters bundle the private core at build time, so consumers install
only the adapter (and React, as a peer dependency).

```text
data-grid/
├── apps/
│   └── playground/               # Vite + React development playground
│       └── src/
│           ├── app/              # App shell + editable/components/virtualized demos
│           ├── main.tsx          # Bootstrap and global style import
│           └── styles/global.css
├── packages/
│   ├── core/                     # Private, framework-agnostic core (source-only)
│   ├── react/                    # Public React adapter, built with Rslib
│   ├── vue/                      # Vue adapter skeleton
│   └── svelte/                   # Svelte adapter skeleton
├── docs/architecture/            # Architecture design, status, and ADRs
├── e2e/                          # Playwright browser tests
├── .agent/                       # Canonical AI instructions and skills
├── .cursor -> .agent             # Cursor-facing symlink
├── AGENTS.md                     # Agent entry point
├── CLAUDE.md                     # Claude entry point
├── .changeset/                   # Changesets release configuration
├── scripts/                      # Repository maintenance scripts
├── pnpm-workspace.yaml           # Workspace boundaries and dependency catalog
├── tsconfig.base.json            # Shared strict TypeScript settings
├── vitest.config.ts              # Unit test configuration
└── playwright.config.ts          # Browser test configuration
```

| Package                          | Role                                                  | Published                      |
| -------------------------------- | ----------------------------------------------------- | ------------------------------ |
| `@zealamic/data-grid-core`       | Framework-independent logic, bundled into adapters    | **No** — private, source-only  |
| `@zealamic/data-grid-react`      | Public React adapter; v1.0.0-beta.1 release candidate | Yes                            |
| `@zealamic/data-grid-vue`        | Future Vue adapter skeleton                           | No — private until implemented |
| `@zealamic/data-grid-svelte`     | Future Svelte adapter skeleton                        | No — private until implemented |
| `@zealamic/data-grid-playground` | Local Vite + React playground                         | No — private app               |

Dependency direction is always **adapter → core**. The playground consumes the React
package. The core never depends on a framework.

## React quick start

```tsx
import {
  createDataGrid,
  getDataGridRowProps,
  useDataGridCell,
  useDataGridContainer,
  useDataGridKeyboard,
} from "@zealamic/data-grid-react";
import type { DataGridColumn } from "@zealamic/data-grid-react";

type Person = { id: number; name: string; role: string };

const rows: Person[] = [
  { id: 1, name: "Ada", role: "Engineer" },
  { id: 2, name: "Grace", role: "Admiral" },
];

const columns: readonly DataGridColumn<Person, number, string>[] = [
  { id: "name", getValue: (row) => row.name },
  { id: "role", getValue: (row) => row.role },
];

const grid = createDataGrid<Person, number, string>({
  rows,
  columns,
  getRowId: (row) => row.id,
});

function Cell({ row, column }: { row: Person; column: DataGridColumn<Person, number, string> }) {
  const cell = { rowId: row.id, columnId: column.id };
  const { cellProps } = useDataGridCell(grid, cell);

  return <td {...cellProps}>{String(column.getValue(row))}</td>;
}

export function PeopleGrid() {
  const onKeyDown = useDataGridKeyboard(grid);
  const { gridProps } = useDataGridContainer(grid, {
    rowCount: rows.length,
    columnCount: columns.length,
  });

  return (
    <table {...gridProps} aria-label="People" onKeyDown={onKeyDown}>
      <tbody>
        {rows.map((row, index) => (
          <tr {...getDataGridRowProps({ rowIndex: index + 1 })} key={row.id}>
            {columns.map((column) => (
              <Cell key={String(column.id)} row={row} column={column} />
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
```

This minimal grid renders and navigates. Editing requires an editor component and an
application `commitEdit` callback; the [getting started guide](docs/getting-started.md) contains
the complete editable example.

## Documentation

Start with the [getting started guide](docs/getting-started.md), [core concepts](docs/core-concepts.md),
and the complete [API reference](docs/api-reference.md). Advanced guides cover custom
editors, async validation, IME, virtualization, clipboard, and history. The detailed
implementation design remains in [`docs/architecture/`](docs/architecture/overview.md).

- [Getting started](docs/getting-started.md)
- [Core concepts](docs/core-concepts.md)
- [API reference](docs/api-reference.md)
- [Guides](docs/README.md#guides)
- [Benchmarks](benchmarks/README.md)
- [v1.0.0-beta.1 release notes](RELEASE_NOTES.md)
- [Release readiness](RELEASE_READINESS.md)
- [Contributing](CONTRIBUTING.md)

## Compatibility

- React peer range: `^18.0.0 || ^19.0.0`; tested with React 19.3.1 (client/E2E) and React
  18.3.1 (client and SSR).
- TypeScript: tested with TypeScript 7.0.2 and TypeScript 5.9.3 (NodeNext resolution).
- Browser verification: Chromium via Playwright 1.65. Firefox/WebKit and real IME behavior are
  not currently verified.
- Node for repository tooling: `>=22.12.0`; pnpm 12.14.0.
- The package is ESM-only and has no runtime dependencies beyond the React peer.

## Playground

No public demo is deployed. Run the local playground with `pnpm dev`; it includes:

- an editable grid with text and select editors
- a Components API table with custom markup and editor slots
- an Excel-style demo with app-owned input and select editors
- a polished fixed-height table with selection and focus styling
- editable ecosystem examples for shadcn/ui, Ant Design, MUI, and React Hook Form + Zod
- a theme-aware Excel-style sheet with gridlines, an accent selection border, and a multi-select tag column
- async validation
- keyboard navigation and range selection
- copy/cut/paste and undo/redo
- an app-owned virtualized 500-row window
- a separate `benchmark.html` performance harness

The playground is a private development app and is not part of the published package.

## Architecture documentation

Architecture design and current implementation status live in
[`docs/architecture/`](docs/architecture/overview.md):

| Document                                                                     | Purpose                                                                                                                  |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| [`overview.md`](docs/architecture/overview.md)                               | System context, package direction, principles, open decisions                                                            |
| [`core-responsibilities.md`](docs/architecture/core-responsibilities.md)     | Core/adapter/consumer boundaries and modules                                                                             |
| [`state-model.md`](docs/architecture/state-model.md)                         | Active, selected, and editing state                                                                                      |
| [`store-and-subscriptions.md`](docs/architecture/store-and-subscriptions.md) | Transactions, snapshots, per-cell subscriptions                                                                          |
| [`editing-lifecycle.md`](docs/architecture/editing-lifecycle.md)             | Session state machine, async validation/commit                                                                           |
| [`editor-contract.md`](docs/architecture/editor-contract.md)                 | Editor registration, focus, keyboard, portals                                                                            |
| [`event-flow.md`](docs/architecture/event-flow.md)                           | Interaction sequence diagrams                                                                                            |
| [`typescript-contracts.md`](docs/architecture/typescript-contracts.md)       | Internal and public type contracts                                                                                       |
| [`keyboard-interaction.md`](docs/architecture/keyboard-interaction.md)       | Keyboard input, navigation, editor claims, IME, editing coordination                                                     |
| [`react-adapter.md`](docs/architecture/react-adapter.md)                     | React hooks, editor slot, keyboard bridge, focus, IME, accessibility, build                                              |
| [`virtualization.md`](docs/architecture/virtualization.md)                   | Stable-ID registration, scroll/focus contract, pending focus, virtualized editing, accessibility                         |
| [`accessibility.md`](docs/architecture/accessibility.md)                     | ARIA utilities, focus model, editor/validation relationships, virtualization accessibility, range semantics, limitations |
| [`range-selection.md`](docs/architecture/range-selection.md)                 | Range model, operations, notifications, Shift+Arrow, pointer lifecycle, rendering/accessibility                          |
| [`clipboard.md`](docs/architecture/clipboard.md)                             | Clipboard data, TSV, copy/cut/paste plans, batch updates, stale guards, browser integration, security                    |
| [`history.md`](docs/architecture/history.md)                                 | Operation history, undo/redo, conflict policy, limits, React shortcuts                                                   |
| [`performance.md`](docs/architecture/performance.md)                         | Benchmarks, baselines, budgets, cell data revisions, optimization evidence                                               |
| [`decisions/`](docs/architecture/decisions/README.md)                        | ADRs, including intentionally open decisions                                                                             |

## Core implementation (Phases 2–11)

Implemented in `packages/core/src`:

- `identity.ts` — immutable `CellAddress`, `createCellAddress`, `cellAddressesEqual`.
- `types.ts` — grid options/state/store contracts, editing sessions, validation, commit
  results, navigation order, and the change event.
- `editing.ts` — editing session value semantics and immutable session transitions.
- `keyboard.ts` — normalized keyboard input/results and command resolution.
- `clipboard.ts` — tagged clipboard data, quoted TSV serialization/parsing, bounded input.
- `store.ts` — `createGridStore`, immutable snapshots, single/range selection, clipboard
  planning/apply, operation history, editing lifecycle, validation/commit orchestration,
  navigation order, subscriptions, and `dispose`.

Implemented editing behavior:

- one editing session per grid instance with a unique session ID;
- initial/draft values held on the session, never written into rows;
- `Object.is` equality (reference equality for objects; no deep cloning);
- synchronous or asynchronous validation before commit;
- optional asynchronous commit orchestration;
- explicit success/no-change/validation-failure/commit-failure/expired/in-progress/
  superseded results;
- a change event returned only in a successful commit result;
- cancellation discards the draft and emits no change;
- selection changes are rejected while editing until commit or cancel;
- keyboard navigation via stable IDs with clamped boundaries;
- Tab/Enter commit-before-navigation and validation/commit failure blocking;
- F2/Escape/Enter/printable editing commands with atomic initial-character seeding;
- editor-claimed keys and IME composition ignored by grid commands.

The core remains private and source-only. Its `build` script is a no-emit TypeScript compile
check; it does not produce a `dist` directory. The React package is the current compiled
and bundled target.

## React adapter (Phases 5–10)

Implemented in `packages/react/src`:

- `create-data-grid.ts` — one public wrapper around exactly one private Core store.
- `hooks.ts` — `useDataGridState`, selection/editing hooks, and granular
  `useDataGridCell` with `cellProps` and focus registration.
- `keyboard.ts` — DOM normalization, composition handling, editor claims,
  `preventDefault` policy, bubbling deduplication, and focus after Core results.
- `data-grid-editor.tsx` — active-cell editor slot with custom editor props and
  focus restoration.
- `focus-manager.ts` — stable-ID registry, pending focus requests, optional scroll
  coordination, latest-request guards, timeouts, and container focus fallback.
- `a11y.ts` — composable container/row/header props, optional counts/indices, and
  container registration.
- `types.ts` — adapter-owned public types with no private Core imports, including
  virtualization and accessibility contracts.

Public declarations are bundled into one `dist/index.d.ts`; the output contains no
`@zealamic/data-grid-core` import or path. React stays external. A packed tarball was
installed into a temporary consumer without Core and loaded successfully.

Virtualization integration is optional and application-owned:

```ts
const grid = createDataGrid({
  rows,
  columns,
  getRowId,
  virtualization: {
    scrollToCell: ({ cell, reason }) => virtualizer.scrollToIndex(indexOf(cell.rowId)),
    focusTimeoutMs: 1000,
  },
});
```

No virtualization library is a dependency. The playground uses a small app-owned window
store over 500 rows to demonstrate off-window navigation, rapid navigation, and editor
remount/focus restoration.

Accessibility utilities are composable and headless:

```tsx
const { gridProps } = useDataGridContainer(grid, {
  rowCount: rows.length + 1,
  columnCount: columns.length,
});

<div {...gridProps} aria-label="People" onKeyDown={onKeyDown}>
  <div {...getDataGridRowProps({ rowIndex: 1 })}>...</div>
</div>;
```

The container is a programmatic focus fallback (`tabIndex=-1`), while the active cell is the
only page tab stop. The adapter never invents labels, counts, positions, disabled states, or
`aria-activedescendant` references.

## Range selection

Range selection is stored in the same Core store as active/selected state:

```ts
const range = useDataGridRange(grid); // resolved bounds or null
const { selectionProps } = useDataGridRangeSelection(grid);

<div {...gridProps} {...selectionProps} onKeyDown={onKeyDown}>
  ...
</div>
```

- Shift+Arrow extends a range; the anchor stays fixed and active/focus move.
- Normal arrows collapse the range through existing navigation.
- Pointer-down starts a single-cell range; dragging extends it; up/cancel finishes.
- `useDataGridCell(...).selected` and `aria-selected` are true for every cell in the range.
- The grid exposes `aria-multiselectable="true"`.
- No selection overlay, CSS, or fill handle is provided.
- Pointer drag uses temporary window listeners only during the drag and resolves cells by
  stable identity; it does not auto-scroll or select unmounted virtualized cells.

See [`docs/architecture/range-selection.md`](docs/architecture/range-selection.md).

## Clipboard

```tsx
const { clipboardProps } = useDataGridClipboard(grid, {
  onResult: (result) => setClipboardStatus(result),
});

<div {...gridProps} {...selectionProps} {...clipboardProps} onKeyDown={onKeyDown}>
  ...
</div>;
```

- Copy captures the selected range (or single cell) as typed clipboard data and TSV.
- Cut captures the payload first, writes it synchronously, then asks the app to clear the
  source through one batch update.
- Paste accepts internal structured data or external TSV, resolves targets by stable ID,
  rejects out-of-bounds targets, and validates changed cells before one batch commit.
- The app supplies `validateCellChange` and `commitCellChanges`; Core never mutates rows.
- Invalid/async validation, stale plans, duplicate/in-flight operations, and commit failures
  are returned rather than silently accepted.
- Editor-owned copy/cut/paste is left to the browser; the hook does not intercept inputs.
- No HTML clipboard, formulas, fill handle, or styled clipboard UI is provided.

See [`docs/architecture/clipboard.md`](docs/architecture/clipboard.md).

## Undo / redo

```tsx
const history = useDataGridHistory(grid);
history.canUndo;
history.canRedo;
```

- Core records only affected cells and their previous/new values; no full-grid snapshots.
- One edit, cut, or multi-cell paste is one history operation.
- Undo/redo applies inverse changes through the application `commitCellChanges` callback.
- A current-value conflict stops undo/redo rather than overwriting external data.
- Default limit is 100 operations; configure with `history: { limit, enabled }`.
- Ctrl/Cmd+Z undo; Ctrl/Cmd+Shift+Z or Ctrl+Y redo.
- Clipboard copy/paste uses the browser's platform shortcut (`Cmd+C/X/V` on macOS,
  `Ctrl+C/X/V` elsewhere); `Ctrl+C` is not a copy shortcut on macOS.
- Editor-native text undo is left alone; shortcuts inside editor inputs are not intercepted.
- `grid.clearHistory()` explicitly invalidates history after an external data refresh.
- No built-in history buttons or status UI; the app owns feedback.

See [`docs/architecture/history.md`](docs/architecture/history.md).

## Performance

- Reproducible Core and browser benchmarks:

  ```bash
  pnpm bench:core
  PLAYWRIGHT_BROWSERS_PATH="$PWD/.playwright-browsers" pnpm bench:react
  ```
- Large-range notification deduplication changed from quadratic to linear:
  **~951 ms → ~5.8 ms** for 10k observed cells.
- Cell state now carries a per-cell data revision so paste/cut/undo data updates rerender only
  affected cells; draft-only notifications do not rerender cells unnecessarily.
- Benchmarks cover 100/1,000/10,000 rows, virtual/non-virtual, selection, editing, range,
  clipboard, history, and render counts.
- Render-count invariants are correctness gates; wall-clock timings are local guidance, not
  CI gates.

See [`docs/architecture/performance.md`](docs/architecture/performance.md) and
[`benchmarks/README.md`](benchmarks/README.md).

## Key decisions

### The core is private and source-only

`@zealamic/data-grid-core` has `private: true`, is never published, and exposes its
TypeScript source to workspace tooling instead of shipping a separate build artifact.
Each adapter bundles the core during its own build. This keeps the published surface
small, avoids a redundant core build, and makes accidental publication impossible.

The core appears in the React package's `devDependencies` rather than `dependencies`:
consumers must not be asked to install a package that cannot be published. Rslib bundles
dev dependencies by default, so the core implementation is inlined into the adapter
output.

### React is a peer dependency and stays external

`react` is declared as a peer dependency and explicitly externalized by Rslib. The React
adapter output contains a runtime `import ... from "react"` and no React implementation.

### Public declarations are bundled and self-contained

The React package emits ESM JavaScript and one bundled `dist/index.d.ts`. Public types are
adapter-owned and do not reference `@zealamic/data-grid-core` or any `src/` path. API
Extractor bundles the declarations because the public surface spans multiple modules.

### Strict, shared TypeScript configuration

All packages extend `tsconfig.base.json` with strict mode, `noUncheckedIndexedAccess`,
`exactOptionalPropertyTypes`, `verbatimModuleSyntax`, and related checks. Shared tool
versions live in the pnpm catalog in `pnpm-workspace.yaml`.

### Naming and TypeScript conventions

Source files and folders use **kebab-case**, including `.tsx` files. React component
identifiers use **PascalCase**, while hooks and functions use **camelCase**. Standard
entry points and tooling files keep their established names: `index.ts`, `index.tsx`,
`main.tsx`, dotfiles, `<tool>.config.ts`, and `tsconfig.*.json`.

Application code, tests, and maintenance scripts are written in **TypeScript**; do not add
new `.js`/`.mjs` source files. Prefer `type` aliases over `interface`, use `import type`
for type-only imports, and use the `@/*` → `src/*` alias for playground-internal imports.

### ESM-only library output

The React adapter is ESM-only. This keeps the foundation simple while the package is
still pre-1.0; additional formats can be added later if a concrete need appears.

### Source aliases in the playground

The playground resolves workspace packages from source via Vite aliases and matching
TypeScript `paths`, so development does not require a prior library build. Playground
internals also use the `@/*` → `src/*` alias. The library build is still verified
independently.

## Getting started

Requirements:

- Node.js `>=22.12.0`
- pnpm `12.14.0` (declared via `packageManager`)

```bash
pnpm install
pnpm dev
```

The playground starts at `http://127.0.0.1:5173`.

For browser tests, install the Playwright Chromium browser once:

```bash
pnpm exec playwright install chromium
```

## Commands

| Command                 | Description                                                        |
| ----------------------- | ------------------------------------------------------------------ |
| `pnpm dev`              | Start the Vite playground                                          |
| `pnpm build`            | Build all publishable workspace packages with Rslib                |
| `pnpm build:playground` | Produce a production build of the playground                       |
| `pnpm typecheck`        | Type-check every package, the playground, and root tooling         |
| `pnpm test`             | Run Vitest unit tests                                              |
| `pnpm test:watch`       | Run Vitest in watch mode                                           |
| `pnpm e2e`              | Run Playwright browser tests (starts the playground automatically) |
| `pnpm e2e:ui`           | Open Playwright's UI mode                                          |
| `pnpm clean`            | Remove build, coverage, and test artifacts                         |
| `pnpm changeset`        | Create a changeset for a future release                            |
| `pnpm version-packages` | Apply changesets and update versions/changelogs                    |
| `pnpm release`          | Publish packages through Changesets                                |

## Testing

- **Vitest** covers cell identity, store state, selection behavior, subscription isolation,
  editing sessions, draft equality, validation, async race handling, commit/cancel,
  keyboard navigation, editor claims, IME policy, re-entrancy, disposal, React hooks,
  granular rerenders, editor lifecycle/focus, portal focus, keyboard normalization,
  `preventDefault` policy, Strict Mode, cell registration, pending focus, timeouts, rapid
  requests, virtualized editing unmount/remount, ARIA prop composition, stable IDs, container
  focus fallback, editor invalid/busy/error relationships, range subscriptions,
  range-wide selection, pointer drag/cleanup, virtualized range state, and the adapter
  public surface.
- **Playwright** verifies the playground in real Chromium: grid rendering, selection,
  arrow/Tab navigation, F2 editing, editor focus, Tab commit, focus restoration, cancel,
  validation failure, off-window navigation, rapid virtualized navigation, editor
  remount/focus restoration, and grid/editor accessibility relationships.

The IME tests cover jsdom event-normalization and legacy key-code behavior. They do not
claim full real browser/OS input-method compatibility.

## AI agent instructions

Agent guidance is stored in the repository and shared across tools:

- [AGENTS.md](AGENTS.md) — canonical entry point for coding agents.
- [CLAUDE.md](CLAUDE.md) — Claude entry point, importing `AGENTS.md`.
- [.agent/SKILL.md](.agent/SKILL.md) — repository structure, naming, package boundaries,
  and verification.
- [.agent/skills/core-development/SKILL.md](.agent/skills/core-development/SKILL.md) —
  framework-agnostic core implementation rules.
- [.agent/skills/react-adapter/SKILL.md](.agent/skills/react-adapter/SKILL.md) — React
  adapter boundary, external-store subscriptions, editor/focus, keyboard/IME, testing.
- [.agent/skills/testing/SKILL.md](.agent/skills/testing/SKILL.md) — unit, subscription,
  editing, virtualization, accessibility, range, clipboard, history, performance, keyboard,
  focus, and IME test requirements.
- `.cursor` is a symlink to `.agent`; edit `.agent` only.

## Goals

- A headless, framework-independent core that owns grid state and behavior.
- Thin framework adapters with idiomatic APIs and minimal runtime overhead.
- Cell-level editing, keyboard navigation, focus integration, and granular reactivity.
- Strong TypeScript types and a small consumer install surface.
- One architecture that can support React first and Vue/Svelte later.

## Non-goals for the release candidate

- Vue and Svelte adapters.
- New product features in the release-preparation phase.
- A built-in table component, editor library, popover system, or styling.
- A disabled/read-only capability or permission system.
- Dynamic model add/remove or sorting/filtering APIs.
- `aria-activedescendant` as a second focus model.
- A built-in virtualization engine, mandatory TanStack Virtual/React Window integration,
  or a global editor layer decision.
- Full browser/OS IME compatibility claims.
- Home/End/PageUp/PageDown, wrapping navigation, sorting, filtering, aggregation, formulas,
  a fill handle, HTML/rich/Excel clipboard formats, or collaborative/persistent/time-travel
  history; no new product features are added in the release-preparation phase.
- Application data persistence, a model-update API, row/column measurement, or a built-in
  scroll container.
- Finalizing the Vue/Svelte APIs or a universal editor API.
- Choosing a floating editor layer versus a per-cell editor; see
  [ADR-0006](docs/architecture/decisions/0006-editor-layer-placement.md).
- Committing to a first-release TanStack Table adapter; see
  [ADR-0007](docs/architecture/decisions/0007-tanstack-table-adapter.md).
- Publishing the core package.
- Bundling React into the React adapter.

## Release model

Releases are managed with [Changesets](https://github.com/changesets/changesets). Only
`@zealamic/data-grid-react` is publishable at this stage. The private core and the
Vue/Svelte skeletons are excluded from publishing until they are deliberately opened up.

## License

MIT
