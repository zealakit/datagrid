# Changesets

This directory holds changesets for releases.

- Run `pnpm changeset` to describe a change and select the affected public package.
- Run `pnpm version-packages` to apply pending changesets and update changelogs.
- Run `pnpm release:check` for a dry run, then `pnpm release` (or `pnpm release:beta`) to
  publish; both go through scripts/publish.ts, which vendors core and dom into the tarball.

Only `@zealakit/datagrid-react` is publishable at this stage. The private Core and the
Vue/Svelte skeletons are intentionally excluded from publishing.
