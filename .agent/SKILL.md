---

name: project-structure
description: >-
Canonical structure, naming, package boundaries, TypeScript conventions, and
verification workflow for the data-grid pnpm monorepo. Use when adding or
moving files, creating packages, extending the playground, writing tests, or
changing build and release configuration.
---

# Data Grid project structure

This skill is the source of truth for how the repository is organized. It adapts the
project-structure skill to a **library monorepo**, not an application codebase.

## When to apply

- Deciding where a new file, package, component, hook, or test belongs.
- Naming folders and files.
- Adding a framework adapter or changing package boundaries.
- Extending the playground with routes or features.
- Changing Rslib, TypeScript, Vitest, Playwright, or Changesets configuration.

## Repository map

```text
data-grid/
├── apps/playground/             # Vite + React development playground
├── packages/core/               # Private, framework-agnostic core (source-only)
├── packages/react/              # Public React adapter, ESM, built with Rslib
├── packages/vue/                # Vue adapter skeleton (private)
├── packages/svelte/             # Svelte adapter skeleton (private)
├── e2e/                         # Playwright browser tests
├── docs/architecture/           # Core architecture, event flow, and ADRs
├── .agent/                      # Canonical agent instructions and skills
│   └── skills/                  # Focused core-development, React, and testing skills
├── .cursor -> .agent            # Cursor-facing symlink
├── AGENTS.md                    # Agent entry point
├── CLAUDE.md                    # Claude-facing entry point
├── scripts/                     # TypeScript maintenance scripts
├── pnpm-workspace.yaml          # Workspace globs and dependency catalog
└── tsconfig.base.json           # Shared strict TypeScript settings
```

## Non-negotiable rules

1. **Kebab-case file and folder names.** This includes `.tsx` source files.
   `product-card.tsx` is correct; `ProductCard.tsx` is not.
2. **PascalCase React identifiers, camelCase hooks/functions.** File
   `product-card.tsx` exports `ProductCard`; file `use-grid-state.ts` exports
   `useGridState`.
3. **TypeScript only.** Do not add `.js` or `.mjs` source files. Maintenance scripts are
   `.ts` and run with `node --experimental-strip-types`.
4. **Use `type` aliases, not `interface`,** except for declaration merging in ambient
   `.d.ts` files. Use `import type` for type-only imports.
5. **Respect package boundaries.** The playground and adapters may consume `core`.
   `core` must never import React, Vue, Svelte, or DOM-specific code.
6. **Do not publish the core.** `@zealamic/data-grid-core` stays `private: true`.
7. **Do not expose private core types in public declarations.** The React package's
   `.d.ts` files must not reference `@zealamic/data-grid-core` or `../core`.
8. **React stays external.** The React adapter must not bundle React.
9. **Phase 13 is the v1.0.0-beta.1 release-validation boundary.** The implemented surface is frozen
   for release-candidate validation, external consumer checks, compatibility verification, and
   publishing readiness. Do not add product features, fill handles, HTML/rich/Excel clipboard
   formats, collaborative/persistent/time-travel history, Vue/Svelte adapters, a built-in
   virtualization engine, a floating editor layer, a disabled/read-only permission system, or
   Phase 14+ work without an explicit request. Do not publish packages, create tags, or deploy.

### Naming exceptions

Keep established entry and tooling names: `index.ts`, `index.tsx`, `main.tsx`, dotfiles,
`<tool>.config.ts`, `tsconfig.*.json`, `package.json`, and `index.html`. Package entry
points are `src/index.ts`; core tests are `*.test.ts`, React tests are `*.test.tsx`, and
both live beside the code they cover.

## Package roles

| Package                          | Role                                               | Publish |
| -------------------------------- | -------------------------------------------------- | ------- |
| `@zealamic/data-grid-core`       | Framework-independent logic, bundled into adapters | No      |
| `@zealamic/data-grid-react`      | React adapter, v1.0.0-beta.1 release candidate     | Yes     |
| `@zealamic/data-grid-vue`        | Future Vue adapter skeleton                        | No      |
| `@zealamic/data-grid-svelte`     | Future Svelte adapter skeleton                     | No      |
| `@zealamic/data-grid-playground` | Local development playground                       | No      |

### Core packaging rules

- Core is source-only and consumed at build time; it has no separate `dist`.
- Core appears in the React package's `devDependencies`, not `dependencies`.
- Rslib bundles dev dependencies by default, inlining core into the adapter output.
- Core must remain framework-agnostic.

### React build rules

- `packages/react/rslib.config.ts` builds ESM with `output.target: 'web'`.
- React and its JSX runtimes are explicitly externalized.
- Public declarations are bundled into one `dist/index.d.ts` with API Extractor
  (`dts: { bundle: true }`).
- Public types are adapter-owned; no private core import or path may appear.
- Generated declarations must remain self-contained.

## Architecture documentation

The Phase 1 design remains the source of truth for the full target architecture. Phase 2
implements identity/store/selection/subscriptions, Phase 3 implements the headless editing
engine, Phase 4 implements normalized keyboard command resolution, Phase 5 implements the
React adapter, Phase 6 implements virtualization-aware focus/editing, Phase 7 implements
accessibility/focus polish, Phase 8 implements range selection, Phase 9 implements clipboard
copy/cut/paste, Phase 10 implements operation history, Phase 11 adds performance benchmarks and targeted
optimizations, and Phase 12 prepared documentation, examples, package validation, CI, and
release readiness; Phase 13 validates the v1.0.0-beta.1 artifact and consumer experience. Vue/Svelte, a built-in virtualizer, a disabled/read-only system,
collaborative/persistent history, and a floating editor layer remain future work.

Read the relevant document before implementing any core or adapter behavior:

- [`docs/architecture/overview.md`](../docs/architecture/overview.md) — system context,
  package direction, open decisions.
- [`docs/architecture/core-responsibilities.md`](../docs/architecture/core-responsibilities.md)
  — core/adapter/consumer boundaries and planned module layout.
- [`docs/architecture/state-model.md`](../docs/architecture/state-model.md) — active,
  selected, and editing state.
- [`docs/architecture/store-and-subscriptions.md`](../docs/architecture/store-and-subscriptions.md)
  — transactions and per-cell subscriptions.
- [`docs/architecture/editing-lifecycle.md`](../docs/architecture/editing-lifecycle.md)
  — editing state machine and async behavior.
- [`docs/architecture/editor-contract.md`](../docs/architecture/editor-contract.md) —
  editor registration, focus, keyboard, portals.
- [`docs/architecture/event-flow.md`](../docs/architecture/event-flow.md) — interaction
  sequences.
- [`docs/architecture/typescript-contracts.md`](../docs/architecture/typescript-contracts.md)
  — internal type contracts.
- [`docs/architecture/keyboard-interaction.md`](../docs/architecture/keyboard-interaction.md)
  — normalized input, navigation, editor claims, IME, editing coordination.
- [`docs/architecture/react-adapter.md`](../docs/architecture/react-adapter.md) — React
  boundary, hooks, editor slot, focus, keyboard bridge, IME, accessibility, build.
- [`docs/architecture/virtualization.md`](../docs/architecture/virtualization.md) — stable-ID
  registration, scroll/focus integration, pending focus, virtualized editing, accessibility.
- [`docs/architecture/accessibility.md`](../docs/architecture/accessibility.md) — ARIA
  utilities, focus model, editor relationships, virtualization accessibility, limitations.
- [`docs/architecture/range-selection.md`](../docs/architecture/range-selection.md) — range
  model, operations, notifications, Shift+Arrow, pointer lifecycle, rendering/accessibility.
- [`docs/architecture/clipboard.md`](../docs/architecture/clipboard.md) — clipboard data,
  TSV, batch updates, browser events, stale guards, security/limitations.
- [`docs/architecture/history.md`](../docs/architecture/history.md) — operation history,
  undo/redo, conflict policy, limits, React shortcuts.
- [`docs/architecture/performance.md`](../docs/architecture/performance.md) — benchmark
  methodology, baselines, budgets, cell data revisions, optimization evidence.
- [`docs/architecture/decisions/`](../docs/architecture/decisions/README.md) — accepted
  decisions and intentionally open decisions.

The following decisions remain open: editor layer placement (ADR-0006) and a first-release
TanStack Table adapter (ADR-0007). Do not treat either recommendation as final.

## Implemented React surface

`packages/react` currently contains:

- `types.ts` — adapter-owned public types with no private core import.
- `create-data-grid.ts` — one public `DataGrid` wrapper around one private Core store.
- `hooks.ts` — broad state, selection/editing, and granular cell subscriptions;
  `useDataGridCell` returns ARIA props and a focus ref.
- `keyboard.ts` — DOM normalization, composition/legacy IME guards, editor claims,
  `preventDefault` policy, bubbling deduplication, and focus after Core results.
- `data-grid-editor.tsx` — active-cell editor slot and explicit editor focus target.
- `focus-manager.ts` — stable-ID registry, pending focus requests, optional app scroll
  callback, latest-request/active-cell guards, timeout, and container fallback.
- `a11y.ts` — composable grid/row/header props, optional counts/indices, container
  registration.
- `range-selection.ts` — pointer range selection with temporary drag listeners and stable-ID
  resolution.
- `clipboard.ts` — browser copy/cut/paste events, typed internal cache, TSV fallback.
- `history.ts` — history-state subscription hook.
- Per-cell data-version snapshots for data-only updates; draft-only notifications do not
  rerender cells.
- `useDataGridRange`/`useDataGridRangeSelection`, `useDataGridClipboard`,
  `useDataGridHistory`, and range-aware cell selection.
- `index.ts` — public exports only.

React remains a peer dependency and stays external; core is bundled; declarations are
bundled into one clean file. The playground demonstrates the adapter with application-owned
markup, data, styling, a custom editor, accessibility relationships, range selection,
clipboard copy/cut/paste with app-owned batch writes, undo/redo status/shortcuts, performance
benchmark modes, and a 500-row app-owned virtual window.

## Implemented core surface

`packages/core` currently contains:

- `identity.ts` — `CellAddress`, `createCellAddress`, `cellAddressesEqual`.
- `types.ts` — grid options/state/store contracts, editing sessions, validation, commit
  results, and the change event.
- `editing.ts` — `Object.is` value semantics and immutable editing-session transitions.
- `keyboard.ts` — normalized keyboard input/result contracts and command resolution.
- `store.ts` — `createGridStore` with selection, editing lifecycle, validation/commit
  orchestration, navigation order, subscriptions, re-entrancy, and `dispose`.

Editing behavior:

- one session per instance with a unique session ID;
- `initialValue`/`draftValue` live on the session and never in rows;
- selection changes throw while editing;
- sync/async validation precedes optional async commit orchestration;
- commit results distinguish committed, unchanged, validation-failed, commit-failed,
  invalid-session, commit-in-progress, and superseded;
- the change event is returned in the successful result (no event bus);
- cancel discards the draft and emits no change;
- Tab/Enter commit before navigating and only navigate on committed/unchanged results;
- arrow navigation clamps at boundaries; printable type-to-edit seeds the draft once;
- editor-claimed and composing input is ignored by the grid.

The core is still private and source-only. Its `build` script is a no-emit TypeScript compile
check, not an emitted artifact; React's build bundles core. The React adapter handles
DOM/focus/IME, editor rendering, virtualization integration, accessibility relationships,
and public APIs. Vue/Svelte, a built-in virtualizer, a disabled/read-only system, and a
floating editor layer are not implemented.

## Focused skills

- **This file / `project-structure`** — repository layout, naming, package boundaries, and
  verification.
- [`skills/core-development/SKILL.md`](skills/core-development/SKILL.md) — rules for
  implementing the framework-agnostic core.
- [`skills/react-adapter/SKILL.md`](skills/react-adapter/SKILL.md) — React boundary,
  external-store subscriptions, editor/focus, keyboard/IME, and React testing conventions.
- [`skills/testing/SKILL.md`](skills/testing/SKILL.md) — unit, subscription, editing,
  keyboard, focus, and IME test requirements.

## Playground structure

The playground is a single-screen Vite app with one real feature:

```text
apps/playground/src/
├── app/
│   ├── index.tsx                 # Thin app shell
│   └── features/grid-demo/       # Basic + virtualized demos, custom editor
├── main.tsx                      # Bootstrap: root mount + global CSS
└── styles/global.css             # Global styles and tokens
```

Use the `@/*` → `src/*` alias for playground-internal imports:

```ts
import { App } from "@/app";
import "@/styles/global.css";
```

When the playground grows, introduce these folders only when they are needed:

```text
apps/playground/src/
├── app/
│   ├── index.tsx                 # Thin shell
│   ├── router/                   # Route composition, lazy screen imports
│   └── features/<feature>/       # One folder per business feature
├── layouts/<name>-layout/        # App chrome around many routes
├── components/                   # Reusable shared UI
├── lib/                          # Non-UI kernel: apis, constants, utils
├── hooks/                        # Cross-feature hooks only
├── configs/                      # Bootstrap configuration
├── assets/locales/<lang>/        # Locale namespaces
└── styles/                       # Global styles and tokens
```

Do not add `src/pages/`, `src/api/`, or a top-level `src/utils/`. The playground is not
an SPA yet; do not create empty feature, router, or layout layers in advance. Promote code
out of `grid-demo` only when a second consumer exists.

### Placement decision tree

1. Tied to one screen/URL? → `app/features/<feature>/<intent>.tsx`
2. UI used by one feature only? → `features/<feature>/components/`
3. App chrome around many routes? → `layouts/<name>-layout/`
4. Truly shared composite? → `components/`
5. API function, route constant, schema, or pure helper? → `lib/`
6. Cross-feature hook? → `hooks/`
7. Global style or token? → `styles/`

Feature code must never deep-import another feature's internals. Promote shared code to
`components/`, `lib/`, or `hooks/` instead.

## TypeScript conventions

- Strict mode is enabled through `tsconfig.base.json`; do not weaken it per package.
- Prefer `type` aliases and `import type`.
- Keep feature-only types near the feature; shared API models belong in `lib/apis/models/`.
- Do not use `any`; use `unknown` and narrow.
- Package configs extend `configs` from the shared base; do not duplicate compiler flags.

## Testing and verification

Run from the repository root:

```bash
pnpm typecheck       # all packages, playground, scripts, and tooling
pnpm test            # Vitest unit tests
pnpm build           # Rslib packages
pnpm build:playground
pnpm e2e             # Playwright; install Chromium once first
pnpm clean
```

Testing requirements, including implemented identity/store/editing/keyboard coverage and
React/browser requirements, are in [`skills/testing/SKILL.md`](skills/testing/SKILL.md)
and [`skills/react-adapter/SKILL.md`](skills/react-adapter/SKILL.md).

Before finishing a structural or build change, also verify:

```bash
cat packages/react/dist/index.d.ts
grep -R "@zealamic/data-grid-core" packages/react/dist --include='*.d.ts'
grep -n 'from "react"' packages/react/dist/index.js
```

Expected: declarations contain no core import, and the JS output imports React while
containing the bundled core implementation.

## Adding a package

1. Create `packages/<kebab-name>/`.
2. Add `package.json` with an explicit name, version `0.0.0`, license, `type: module`,
   and `private: true` unless it is intentionally publishable.
3. Add `tsconfig.json` extending `../../tsconfig.base.json`.
4. Add `src/index.ts` and colocated tests.
5. Add a build script only if the package ships its own output; workspace adapters bundle
   core instead of publishing it.
6. Add the package to Changesets only when it becomes publishable.

## Anti-patterns

| Do not                                                      | Do instead                                           |
| ----------------------------------------------------------- | ---------------------------------------------------- |
| `App.tsx`, `ProductCard.tsx`                                | `app.tsx`, `product-card.tsx` + PascalCase export    |
| `src/pages/`, `src/api/`                                    | `app/features/`, `lib/apis/` (when applicable)       |
| `.js` / `.mjs` source                                       | `.ts` / `.tsx`                                       |
| `interface` for props/models                                | `type`                                               |
| React inside the core package                               | Core stays framework-agnostic                        |
| Core in React `dependencies`                                | Core in `devDependencies`, bundled by Rslib          |
| Core paths in public `.d.ts`                                | Self-contained declarations                          |
| Empty feature/router layers                                 | Add them only when real screens exist                |
| Publishing private packages                                 | Keep `private: true` until intentionally released    |
| Passing the Core store through public React types           | Use the adapter-owned `DataGrid` wrapper/types       |
| Subscribing every cell to broad state                       | Use `useDataGridCell`/`subscribeCell` for cell state |
| Commit-on-blur or commit-on-unmount editors                 | Require explicit `commit`/`cancel`                   |
| Inferring editor key claims from DOM focus                  | Use explicit `preventDefault`/`stopPropagation`      |
| Using array indices for virtualized focus                   | Register by stable `{ rowId, columnId }`             |
| Adding a virtualizer dependency to the adapter              | Use optional app `scrollToCell`                      |
| Committing/cancelling on virtual unmount                    | Keep Core session; remount editor                    |
| Waiting forever for an unmounted cell                       | Use `focusTimeoutMs` and latest-request guards       |
| Inventing ARIA counts/indices                               | Emit only app-supplied values                        |
| Adding `aria-activedescendant` beside real focus            | Keep the roving real-focus model                     |
| Emitting disabled/read-only ARIA without behavior           | Defer a capability model                             |
| Letting a focused cell/editor unmount drop focus            | Use container/duplicate fallback                     |
| Adding a second range/selection store                       | Extend the existing selection snapshot               |
| Using indices for range bounds                              | Resolve stable IDs against navigation order          |
| Registering permanent global pointer listeners              | Attach only during drag and clean up                 |
| Adding range click selection beside pointer drag            | Choose one selection path; avoid clearing drags      |
| Implementing clipboard as Core DOM/system APIs              | Keep events in the adapter and planning in Core      |
| Mutating application rows in Core for cut/paste             | Require the app batch callback                       |
| Validating cut clearing with paste rules                    | Validate paste only; app owns cut policy             |
| Adding HTML/rich clipboard parsing                          | Keep TSV/text-only in Phase 9                        |
| Snapshotting the whole grid for history                     | Store affected-cell previous/new values              |
| Mutating rows in Core for undo/redo                         | Use the app batch callback                           |
| Blindly restoring after external changes                    | Conflict-check current values                        |
| Recording failed/no-op/cancelled operations                 | Record only successful changed batches               |
| Intercepting native editor undo                             | Skip editor-owned shortcut targets                   |
| Optimizing without a benchmark baseline                     | Measure, identify, change one thing, re-measure      |
| Returning a new cell snapshot for every notification        | Use per-cell data revisions                          |
| Replacing the store with a reactive framework speculatively | Keep the measured architecture                       |
| Adding product features during Phase 13                     | Freeze the surface; fix release blockers only        |
| Adding an editor label automatically                        | Leave labels/messages to the app/editor              |

## Related

- Root agent entry point: `AGENTS.md`
- Claude entry point: `CLAUDE.md`
- Repository overview: `README.md`
- Architecture docs: `docs/architecture/overview.md`
- Core development skill: `.agent/skills/core-development/SKILL.md`
- React adapter skill: `.agent/skills/react-adapter/SKILL.md`
- Testing skill: `.agent/skills/testing/SKILL.md`
- Cursor rule wrapper: `.agent/rules/project-structure.mdc`
