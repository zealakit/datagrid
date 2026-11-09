# Documentation

## Start here

- [Getting started](getting-started.md) — install, requirements, minimal working grid.
- [Core concepts](core-concepts.md) — headless boundaries, identity, state, editing, focus,
  range, clipboard, history, performance.
- [API reference](api-reference.md) — intended public exports, signatures, and constraints.
- [Components API](components-api.md) — declarative headless composition and the three API branches.
- [Public API review](public-api-review.md) — release-candidate coherence and known gaps.

## Guides

- [Custom editors](guides/custom-editors.md) — text, select, autocomplete, popover/portal, and
  read-only policy.
- [Async validation](guides/async-validation.md) — promises, stale results, batch validation.
- [IME and international input](guides/ime-and-international-input.md) — native composition,
  editor key ownership, limitations.
- [Virtualized grids](guides/virtualization.md) — app-owned window, focus requests, unmount
  behavior.
- [Clipboard, batch updates, and undo/redo](guides/clipboard-and-history.md) — application
  write contract, TSV, conflicts, history limits.

## Architecture and decisions

The detailed implementation design remains in [`architecture/`](architecture/overview.md),
including state/store, editing, keyboard, accessibility, virtualization, range, clipboard,
history, performance, and all ADRs.

## Release

- [v1.0.0-beta.1 release notes](../RELEASE_NOTES.md)
- [Release readiness](../RELEASE_READINESS.md)
- [Changelog](../packages/react/CHANGELOG.md)
- [Contributing](../CONTRIBUTING.md)
- [Benchmarks](../benchmarks/README.md)
