# Contributing

## Requirements

- Node.js `>=22.12.0`
- pnpm `12.14.0` (declared in `package.json`)
- Chromium installed through Playwright for browser benchmarks

## Setup

```bash
pnpm install
pnpm exec playwright install chromium
```

## Commands

```bash
pnpm dev                 # Astro Starlight docs site (apps/docs)
pnpm dev:docs            # same as pnpm dev
pnpm sync:docs           # Sync package markdown guides into the docs site
pnpm typecheck           # packages, docs, scripts, tooling
pnpm test                # Core + React Vitest suites
pnpm lint                # oxlint
pnpm format              # oxfmt (writes double quotes)
pnpm format:check        # oxfmt check
pnpm build               # package builds
pnpm build:docs          # production docs site build
pnpm validate:package    # package metadata/declarations/tarball checks
pnpm bench:core          # Node/Vitest benchmarks
pnpm bench:react         # Playwright browser benchmark (benchmarks/react-harness)
```

oxfmt is the source of truth for formatting. JavaScript/TypeScript/JSX use double quotes,
two-space indentation, and a 100-column line width. `pnpm format` writes formatting;
`pnpm format:check` verifies it. `pnpm lint` runs oxlint (`.oxlintrc.json`); a suppression needs a reason:
`// oxlint-disable-next-line <rule> -- why`. Unused suppressions fail the lint.

## Architecture rules

- Core is private, framework-agnostic, and DOM-free.
- The React adapter bundles Core and keeps React external.
- Public declarations must not reference `@zealakit/datagrid-core`.
- Stable `{ rowId, columnId }` identity is required; never use array positions for persistent
  state.
- Do not add a second selection/range/clipboard/history store.
- Application data writes remain in application callbacks.
- Add tests for behavior, not implementation details.
- Update the package README (`packages/core`, `packages/react`) and the relevant `.agent`
  skills when changing contracts.
- Live demos live in `apps/docs/src/examples`; do not revive a separate playground package.

Start with [AGENTS.md](https://github.com/zealakit/datagrid/blob/main/AGENTS.md) and [`.agent/SKILL.md`](https://github.com/zealakit/datagrid/blob/main/.agent/SKILL.md), then read
[`packages/core/README.md`](https://github.com/zealakit/datagrid/blob/main/packages/core/README.md) and
[`packages/react/README.md`](https://github.com/zealakit/datagrid/blob/main/packages/react/README.md).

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
