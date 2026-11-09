# Contributing

## Requirements

- Node.js `>=22.12.0`
- pnpm `12.14.0` (declared in `package.json`)
- Chromium installed through Playwright for browser tests

## Setup

```bash
pnpm install
pnpm exec playwright install chromium
```

## Commands

```bash
pnpm dev                 # Vite playground
pnpm typecheck           # packages, playground, scripts, tooling
pnpm test                # Core + React Vitest suites
pnpm e2e                 # Playwright Chromium E2E
pnpm lint                # Biome lint
pnpm format              # Biome format (writes double quotes)
pnpm format:check        # Biome format check
pnpm build               # package builds
pnpm build:playground    # production playground build
pnpm validate:package    # package metadata/declarations/tarball checks
pnpm bench:core          # Node/Vitest benchmarks
pnpm bench:react         # Playwright browser benchmark
```

Biome is the source of truth for formatting. JavaScript/TypeScript/JSX use double quotes,
two-space indentation, and a 100-column line width. `pnpm format` writes formatting;
`pnpm format:check` verifies it.

## Architecture rules

- Core is private, framework-agnostic, and DOM-free.
- The React adapter bundles Core and keeps React external.
- Public declarations must not reference `@zealamic/data-grid-core`.
- Stable `{ rowId, columnId }` identity is required; never use array positions for persistent
  state.
- Do not add a second selection/range/clipboard/history store.
- Application data writes remain in application callbacks.
- Add tests for behavior, not implementation details.
- Update architecture docs and relevant `.agent` skills when changing contracts.

Start with [AGENTS.md](AGENTS.md), [`.agent/SKILL.md`](.agent/SKILL.md), and
[`docs/architecture/overview.md`](docs/architecture/overview.md).

## Changesets

The React adapter is the only publishable package. Add a changeset for user-visible changes:

```bash
pnpm changeset
```

Do not run `pnpm version-packages` or `pnpm release` without release authorization.

## Pull requests

Include:

- What changed and why.
- Verification commands/results.
- API/documentation impact.
- Accessibility/virtualization/clipboard/history impact where relevant.
- A changeset for public adapter changes.
