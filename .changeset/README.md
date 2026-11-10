# Changesets

This directory holds changesets for releases.

- Run `pnpm changeset` to describe a change and select the affected public package.
- Run `pnpm version-packages` to apply pending changesets and update changelogs.
- Run `pnpm release` to publish the resulting versions.

Only `@zealakit/data-grid-react` is publishable at this stage. The private core and the
Vue/Svelte skeletons are intentionally excluded from publishing.
