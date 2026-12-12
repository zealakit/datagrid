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
pnpm dev:react           # React 3-tab showcase (examples/react)
pnpm dev:nextjs          # Next.js App Router example (examples/nextjs)
pnpm dev:vue             # Vue 3 + VeeValidate showcase (examples/vue)
pnpm dev:svelte          # Svelte 5 showcase (examples/svelte)
pnpm dev:vanilla         # Vanilla DOM + Zod showcase (examples/vanilla)
pnpm typecheck           # packages, examples, scripts, tooling
pnpm test                # Core, DOM, and adapter Vitest suites
pnpm lint                # oxlint
pnpm format              # oxfmt (writes double quotes)
pnpm format:check        # oxfmt check
pnpm build               # package builds
pnpm validate:package    # package metadata/declarations/tarball checks
pnpm bench:core          # Node/Vitest benchmarks
pnpm bench:react         # Playwright browser benchmark (benchmarks/react-harness)
```

`oxfmt` is the source of truth for formatting. JavaScript/TypeScript/JSX use double quotes,
two-space indentation, and a 100-column line width. `pnpm format` writes formatting;
`pnpm format:check` verifies it. `pnpm lint` runs `oxlint` (`.oxlintrc.json`); a suppression needs a reason:
`// oxlint-disable-next-line <rule> -- why`. Unused suppressions fail the lint.

## Architecture Rules

- `@zealakit/datagrid` is private, framework-agnostic, and DOM-free.
- `@zealakit/datagrid-dom` is private and framework-free; both core and dom are vendored into the four public adapters (`react`, `vue`, `svelte`, `vanilla`) at pack time.
- `@zealakit/ui-engine` is a peer dependency of all four adapters (used strictly for `announce` and `createLayer`).
- Public declarations must not reference `@zealakit/datagrid` or `@zealakit/datagrid-dom`.
- Stable `{ rowId, columnId }` identity is required; never use array positions for persistent state.
- Do not add a second selection/range/clipboard/history store.
- Application data writes remain in application callbacks (`onCellChange` / `onCellsChange`).
- No HTML sinks (`dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `style.cssText`, `v-html`, `{@html`).
- Add tests for behavior, not implementation details.
- Update the relevant package overview (`docs/packages/{core,dom,react,vue,svelte,vanilla}/overview.<locale>.md`), package card (`packages/{core,dom,react,vue,svelte,vanilla}/README.md`), consumer skill (`skills/datagrid-*.md`), and `.agent/` skills when changing contracts.
- Live demos live in `examples/{react,nextjs,vue,svelte,vanilla}`.

Start with [AGENTS.md](https://github.com/zealakit/datagrid/blob/main/AGENTS.md) and [`.agent/SKILL.md`](https://github.com/zealakit/datagrid/blob/main/.agent/SKILL.md), then read [`docs/specs/brd/brd.en-US.md`](https://github.com/zealakit/datagrid/blob/main/docs/specs/brd/brd.en-US.md), [`docs/specs/spec/spec.en-US.md`](https://github.com/zealakit/datagrid/blob/main/docs/specs/spec/spec.en-US.md), and [`docs/packages/core/overview.en-US.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.en-US.md).

## Changesets

All four framework adapters (`@zealakit/datagrid-react`, `@zealakit/datagrid-vue`, `@zealakit/datagrid-svelte`, `@zealakit/datagrid-vanilla`) are publishable (`v1.0.0-beta.1`). Add a changeset for user-visible changes:

```bash
pnpm changeset
```

Do not run `pnpm version-packages` or `pnpm release` without release authorization.

## Pull Requests

Include:

- What changed and why.
- Verification commands and results.
- API, documentation, and skill impact.
- Accessibility, virtualization, clipboard, or history impact where relevant.
- A changeset for public adapter changes.
