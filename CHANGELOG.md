# Changelog

> Per `D23` / `D18`, the maintainer owns all version numbers and publication dates. No version is set and nothing here is published until release.

## Unreleased

### Added

- `@zealakit/datagrid-vue`, `@zealakit/datagrid-svelte`, and `@zealakit/datagrid-vanilla` adapters with shared DOM helpers (`packages/dom/src/shared/*`), conformance tests, and MIT `LICENSE` files.
- Runnable examples under `examples/{vanilla,react,vue,svelte,nextjs}` and agent skills under `skills/datagrid-{react,vue,svelte,vanilla}.md`.
- Trilingual root and adapter READMEs (`README.md`, `README_VI.md`, `README_CN.md`).
- Release and ecosystem gates (`readme:check`, `check:local-engine`, `check:html-sinks`, `check:engine-usage`, `check:internal-leak`, `check:file-names`) and local dependency monitor (`monitor/`).

### Changed

- Integrate `@zealakit/ui-engine` for announcements, editor layers, and menu layers.
- Generalize vendored packaging and dry-run release auditing (`scripts/pack-packages.ts`, `scripts/publish.ts`) across all four adapter packages.
