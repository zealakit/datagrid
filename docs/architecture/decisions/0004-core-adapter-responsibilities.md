# ADR-0004: Core and adapter responsibilities

- **Status:** Accepted; Core and the React adapter are implemented; Vue/Svelte adapters remain future
- **Date:** 2026-11-08
- **Related:** [`core-responsibilities.md`](../core-responsibilities.md), [`editor-contract.md`](../editor-contract.md)

## Context

The core must work with React, Vue, and Svelte. Framework rendering, focus, keyboard
events, IME, portals, and editor components are inherently environment-specific. If any of
these leak into core, the core becomes framework- or DOM-coupled and cannot be reused
cleanly.

## Decision

### Core responsibilities

Core owns logical identity, row/column models needed for commands, active/selected/editing
state, draft and session lifecycle, validation/commit orchestration, store transactions,
commit/cancel results, and normalized keyboard command resolution. Navigation uses the
store's cached row/column order and atomic selection. The core does not broadcast domain
events; the successful commit result carries the change.

### Adapter responsibilities

Adapters own rendering, DOM event mapping, focus/roving tabindex, scroll/virtualization,
keyboard interpretation, IME composition, editor registry/components, portals/popovers,
focus scopes, and framework-specific subscription hooks.

### Focus ownership

- Core owns the **logical** active cell and editing session.
- Adapter owns **DOM** focus and restoration.
- Adapter focuses the editor after mounting and restores focus after commit/cancel.
- Core never calls `focus()`, queries elements, or stores DOM nodes.

### Keyboard ownership

- Adapter translates DOM events/focus into normalized `KeyboardInput`; Core never receives
  browser events or queries focus.
- Adapter determines `editorClaimsKey`; Core ignores editor-owned input.
- Core resolves semantic commands (navigation, edit start/commit/cancel, type-to-edit) and
  coordinates selection/editing.
- IME composition suppresses navigation/commit/type-to-edit until composition ends.

### Editor registry

The adapter owns the registry that maps a column to a framework editor component. The
React adapter resolves the component from its own column definitions by `columnId`, so Core
continues to store only the cell and session ID. An absent editor is an adapter/application
condition, not a Core error.

### Data ownership

Consumers own row data and persistence. Core invokes an optional injected commit callback
and never writes rows directly. The application persists the returned `EditChange` when no
commit callback is used.

## Consequences

### Positive

- Core is testable in Node without DOM shims.
- One core serves all adapters.
- Framework-specific behavior can evolve without changing core state contracts.
- Portals and popovers do not force DOM concepts into core.
- Public adapter declarations can be designed independently of internal core types.

### Negative

- The adapter carries substantial focus/keyboard/editor logic.
- Core cannot validate that an editor ID exists; the adapter must.
- Some behavior (commit-on-blur, focus restoration) is adapter policy and may differ
  between adapters unless a shared adapter contract is added later.
- Debugging requires tracing both core events and adapter DOM behavior.

## Alternatives

### DOM-aware core

Rejected. It would block Vue/Svelte reuse, make Node testing harder, and couple state to
rendering.

### Core-owned editor registry

Rejected. Registering React/Vue/Svelte components in core would import framework types or
force an opaque component abstraction. An adapter-owned registry is simpler and keeps
public declarations clean.

### Core-owned DOM keyboard mapping

Rejected. Core does not own DOM event translation, focus, IME listeners, or editor claims.
Core does own semantic command resolution from normalized input, because otherwise each
adapter would duplicate navigation/commit coordination.

## Guardrails

- No React/Vue/Svelte/DOM imports in `packages/core`.
- No editor component types in core.
- No `document`, `window`, `HTMLElement`, or DOM event types in core signatures.
- Adapters translate DOM events into normalized input, resolve editor claims, and apply
  focus; Core resolves semantic commands and store transitions.
- Public adapter declarations must not import private core types.
