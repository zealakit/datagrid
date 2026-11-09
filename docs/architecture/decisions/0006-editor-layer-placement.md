# ADR-0006: Editor layer placement — per-cell versus floating

- **Status:** Proposed (intentionally open)
- **Date:** 2026-11-08
- **Related:** [`editor-contract.md`](../editor-contract.md)

## Context

An editor can be mounted in two broad ways:

1. **Inside each cell.** The editor is a child of the cell (or its wrapper), and the cell
   owns positioning.
2. **A single floating layer.** The adapter renders one active editor in a global layer
   positioned over the active cell.

Both must work with the core contract, which only knows the logical cell and session. The
choice affects overflow, virtualization, focus management, outside-click behavior,
complex editors, and accessibility. It is not required to be final during the design phase.

## Options

### Option A — Editor mounted inside each cell

**Strengths**

- Simple DOM ownership and natural focus order.
- Cell styling, sizing, and accessibility relationships are straightforward.
- No global layer lifecycle or positioning calculation.
- Easy to keep editor state colocated with the cell.

**Weaknesses**

- An overflowing editor can be clipped by the cell/scroll container.
- Virtualization may unmount the cell and thus the editor.
- Complex popover editors must portal their content anyway.
- Scrolling can move the cell; a cell-contained editor moves with it naturally, but a
  portal overlay needs anchoring.

### Option B — Single floating editor layer

**Strengths**

- Editor is not clipped by cell/table overflow.
- One lifecycle for the active editor; easier to support complex or large editors.
- Can maintain an editor while the anchor cell remains in the model.
- Consistent layer for popovers and positioning.

**Weaknesses**

- Requires anchoring, collision handling, scrolling updates, resize handling, and
  cleanup.
- Focus scope and outside-click semantics are more complex.
- Accessibility relationships (`aria-controls`, labels) must be maintained across portals.
- If the anchor cell is virtualized out, the layer has no stable visual position.

### Option C — Per-cell editor root with portaled popover content (hybrid)

The editor root is mounted in the cell, while any popover content is portaled to a layer.

**Strengths**

- Keeps the simple focus/anchor path for inline editors.
- Supports autocomplete/date-picker/popover editors without a global editor layer.
- Can be adopted without changing the core contract.
- Defers the global-layer decision.

**Weaknesses**

- Two focus scopes to coordinate for the editor root and popover.
- Outside-click behavior must understand both surfaces.
- Cell clipping still affects the root, though not the portaled content.

## Recommendation

Start the editor implementation phase with **Option C: a per-cell editor root, allowing
popover content to portal**
through the adapter. It is the smallest path that supports inline editors and common
popover editors while keeping focus and positioning under adapter control.

Revisit the decision if:

- virtualized cells can scroll out of the mounted window while editing and the product
  requires the editor to remain open,
- editor surfaces must exceed cell/table overflow frequently,
- or a global editor layer demonstrably simplifies focus and accessibility.

## Decision status

This ADR is **not accepted as final**. The core contract remains layer-neutral: the core
stores only `cell` and `sessionId`; the Phase 5 React adapter resolves the editor by
`columnId` and exposes a layer-neutral `DataGridEditor` slot. The slot can be rendered per
cell or in an application-controlled overlay without a Core change. The playground uses a
per-cell slot, but that is a demonstration, not a final layer decision.

## Consequences of leaving it open

- The React adapter isolates editor mounting behind `DataGridEditor`; the choice can change
  without touching Core.
- Browser tests should assert focus behavior through the adapter, not assume a particular
  DOM parent.
- Accessibility relationships should be documented per implementation once the layer
  choice is made.

## Open questions

- Does a virtualized-out edited cell cancel editing, keep a detached editor, or prevent
  virtualization of the active cell?
  - **Phase 6 answer:** the Core session is kept, the editor unmounts with its cell, and the
    editor remounts with the same draft when the cell returns. See
    [`ADR-0010`](0010-virtualization-integration.md). The layer-placement decision remains
    open.
- Should outside-click commit or cancel by default?
- Does the first release need a global layer for complex cell editors?
