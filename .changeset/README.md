# Changesets

This directory holds changesets for releases.

- Run `pnpm changeset` to describe a change and select the affected public package.
- Run `pnpm version-packages` to apply pending changesets and update changelogs.
- Run `pnpm release:check` for a dry run, then `pnpm release` (or `pnpm release:beta`) to
  publish; both go through scripts/publish.ts, which vendors core and dom into the tarball.

Only the public framework adapters (`@zealakit/datagrid-react`, `@zealakit/datagrid-vue`,
`@zealakit/datagrid-svelte`, `@zealakit/datagrid-vanilla`) are publishable. The private Core
(`@zealakit/datagrid-core`) and DOM (`@zealakit/datagrid-dom`) packages are intentionally excluded
from publishing and are vendored into adapter tarballs at pack time.
