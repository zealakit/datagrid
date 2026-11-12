# `@zealakit/datagrid-docs`

Astro Starlight documentation website for Zealakit Data Grid (Zealagrid).

## Commands

From the repository root:

```bash
pnpm install
pnpm sync:docs      # copy guides from packages/react/docs
pnpm dev:docs       # http://localhost:4321
pnpm build:docs
```

Or from this package:

```bash
pnpm sync:content
pnpm dev
pnpm build
```

## Content sources

| Site page                      | Source of truth                                                                                  |
| ------------------------------ | ------------------------------------------------------------------------------------------------ |
| Prebuilt & Base guides         | Authored in `src/content/docs/guides/*.mdx` with demos in `src/examples/`                        |
| Examples                       | Authored in `src/content/docs/guides/examples/*.mdx` (React, Vue, Svelte)                        |
| Hooks & Functions              | Authored in `src/content/docs/guides/hooks-and-functions/*.mdx` (React, Vue, Svelte)             |
| API reference                  | Synced from [`packages/react/docs/api-reference.md`](../../packages/react/docs/api-reference.md) |
| Introduction / getting started | Authored in `src/content/docs/`                                                                  |

Re-run `pnpm sync:docs` after editing `packages/react/docs/api-reference.md`. Interactive guide
pages under `guides/` are authored in this package and are not overwritten by the sync.

Deploy target is the GitHub Pages project site (`base: /datagrid`).
