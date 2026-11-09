# ADR-0007: TanStack Table adapter in the first release

- **Status:** Deferred (intentionally open)
- **Date:** 2026-11-08
- **Related:** [`overview.md`](../overview.md)

## Context

TanStack Table is a popular headless table library with its own row model, column
definitions, sorting/filtering/grouping pipeline, and framework adapters. A TanStack Table
adapter could broaden adoption and let consumers reuse existing table state.

The project is introducing its own private core with cell identity, interaction state,
editing, and subscriptions. Its public API is not designed yet.

## Options

### Option A — Include a TanStack Table adapter in the first release

**Strengths**

- Reaches TanStack's ecosystem and existing table configurations.
- Could reuse TanStack's row model and column definition conventions.
- Lower adoption friction for teams already using it.

**Weaknesses**

- Requires mapping two state models: TanStack row model and our core cell/store model.
- Sorting/filtering/grouping are explicitly out of scope for the first core release.
- Adds a third-party dependency and compatibility matrix before our own API is stable.
- Risks designing our core around TanStack concepts rather than our identity/editing
  model.
- Broadens the first-release test and documentation surface significantly.

### Option B — Defer the TanStack adapter

**Strengths**

- Keeps the first release focused on the core and React adapter.
- Lets the public API and editor contract stabilize first.
- Avoids committing to an integration before the core can express its own value.
- Keeps dependencies minimal, consistent with Phase 0 constraints.

**Weaknesses**

- Less immediate ecosystem reach.
- Consumers who want TanStack integration must wait or build their own bridge.
- A later adapter may need to bridge assumptions that were not considered early.

## Recommendation

**Defer the TanStack Table adapter from the first release.** Build and validate the core,
React adapter, and editor lifecycle first. Revisit once:

- the public adapter API is stable,
- editing and focus behavior are covered by browser tests,
- and there is a concrete consumer request or integration design.

## Decision status

This ADR is **not accepted as a first-release commitment**. The recommendation is to defer,
not to permanently reject. Reopening it requires a concrete integration proposal covering:

- row model ownership and identity mapping,
- sorting/filtering interaction with core state,
- column definition translation,
- editor registry mapping,
- bundle size and dependency impact,
- test strategy across two libraries.

## Consequences of deferring

- No TanStack dependency is added now.
- The core's row/column model should remain adapter-neutral and must not be shaped around
  TanStack types.
- A future adapter can be added as a package that consumes core; core must not import it.
- Documentation should avoid promising first-release TanStack support.
