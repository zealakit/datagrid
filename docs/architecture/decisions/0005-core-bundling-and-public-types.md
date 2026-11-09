# ADR-0005: Core bundling and public type boundary

- **Status:** Accepted (established in Phase 0; constraints clarified here)
- **Date:** 2026-11-08
- **Related:** [`overview.md`](../overview.md), [`typescript-contracts.md`](../typescript-contracts.md)

## Context

The core is an implementation detail shared by multiple adapters. It is not intended for
direct installation. Publishing it would create a second public package to version, and
consumers could import private internals or create version skew with an adapter.

At the same time, adapters need core logic at runtime and need to avoid leaking private
package paths into public TypeScript declarations.

## Decision

Keep the established bundling model:

- `@zealamic/data-grid-core` is `private: true`.
- It is source-only (`src/index.ts`), with no separate build artifact.
- It is listed in an adapter's `devDependencies` (`workspace:*`), not runtime
  `dependencies`.
- Rslib bundles the core into the adapter because dev dependencies are bundled by default.
- React remains a peer dependency and is explicitly externalized.
- Adapters must not re-export core internals as their public API without a deliberate
  declaration strategy.
- Generated public declarations must not reference `@zealamic/data-grid-core` or relative
  paths into `packages/core`.

## Consequences

### Positive

- Consumers install only the adapter (plus its framework peer).
- No private package can be installed or published accidentally.
- No version skew between core and adapter.
- The core can change internals without a separate release process.
- Tree-shaking can remove unused adapter/core code from application bundles.

### Negative

- Each adapter ships its own copy of core. Using React and Vue adapters together would
  duplicate core in the application bundle.
- Debugging bundled core code requires source maps.
- Private core source may be visible in published source maps.
- Public types cannot simply re-export internal core types; adapters need their own types
  or declaration bundling.

## Alternatives

### Publish core as a public package

Rejected. It expands the public surface, requires independent versioning, and encourages
direct imports of internals.

### Make core a peer dependency

Rejected. Consumers would have to install an internal package and manage versions, which
is exactly the coupling the bundling model avoids.

### Build a shared core artifact and bundle it into adapters

Not chosen for the initial architecture. It adds a redundant build step and ordering
without a runtime benefit. Core remains source-only until a concrete need appears.

## Declaration strategy

The React adapter now exposes a real public API. It uses adapter-owned public types mapped
to internal Core types, and bundles its declarations into one file with API Extractor. The
final `dist/index.d.ts` contains no private Core import or path. The general options remain:

1. **Adapter-owned public types** mapped to internal core types at the boundary. Preferred
   for a small, stable public surface.
2. **Bundled declarations** that inline required core types, with an automated check that
   no private package path remains. The React adapter uses API Extractor declaration
   bundling now that its public surface spans multiple modules.

Do not re-export core types directly from an adapter unless declaration bundling is in
place. The React adapter uses adapter-owned types and does not re-export Core types. The
verification remains:

```bash
grep -R "@zealamic/data-grid-core" packages/react/dist --include='*.d.ts'
```

No matches are allowed.

## Guardrails

- `packages/core/package.json` keeps `private: true`.
- Core has no `dependencies`.
- React package lists core under `devDependencies`.
- Rslib externalizes React/JSX runtimes.
- Build checks verify core-in-JS and no-core-in-declarations.
- No public package subpath exports from core.
