// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { createFocusManager } from "../src/shared/focus-manager.js";
import type { DataGridCellAddress } from "../src/types/index.js";

const cellA: DataGridCellAddress<number, string> = {
  rowId: 1,
  columnId: "name",
};
const cellB: DataGridCellAddress<number, string> = {
  rowId: 2,
  columnId: "name",
};

function createButton(label: string): HTMLButtonElement {
  const button = document.createElement("button");
  button.textContent = label;
  document.body.append(button);
  return button;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("FocusManager", () => {
  it("focuses a mounted cell immediately without requesting a scroll", async () => {
    const scrollToCell = vi.fn();
    const manager = createFocusManager<number, string>({
      isCurrentCell: (cell) => cell.rowId === cellA.rowId,
      scrollToCell,
      focusTimeoutMs: 50,
    });
    const button = createButton("cell");

    manager.registerCell(cellA, button);

    await expect(manager.requestFocus(cellA, "navigation")).resolves.toBe(true);
    expect(document.activeElement).toBe(button);
    expect(scrollToCell).not.toHaveBeenCalled();
  });

  it("waits for an unmounted target to register and focuses it", async () => {
    const scrollToCell = vi.fn();
    const manager = createFocusManager<number, string>({
      isCurrentCell: (cell) => cell.rowId === cellA.rowId,
      scrollToCell,
      focusTimeoutMs: 100,
    });

    const focused = manager.requestFocus(cellA, "navigation");

    expect(scrollToCell).toHaveBeenCalledWith({
      cell: cellA,
      reason: "navigation",
    });

    const button = createButton("late cell");

    manager.registerCell(cellA, button);

    await expect(focused).resolves.toBe(true);
    expect(document.activeElement).toBe(button);
  });

  it("supports multiple registrations and falls back after cleanup", async () => {
    const manager = createFocusManager<number, string>({
      isCurrentCell: () => true,
      focusTimeoutMs: 50,
    });
    const first = createButton("first");
    const second = createButton("second");

    manager.registerCell(cellA, first);
    const unregisterSecond = manager.registerCell(cellA, second);

    await expect(manager.requestFocus(cellA, "navigation")).resolves.toBe(true);
    expect(document.activeElement).toBe(second);

    unregisterSecond();

    await expect(manager.requestFocus(cellA, "restore")).resolves.toBe(true);
    expect(document.activeElement).toBe(first);
  });

  it("removes stale disconnected elements before resolving focus", async () => {
    const manager = createFocusManager<number, string>({
      isCurrentCell: () => true,
      focusTimeoutMs: 50,
    });
    const stale = createButton("stale");
    const fresh = createButton("fresh");

    manager.registerCell(cellA, stale);
    stale.remove();
    manager.registerCell(cellA, fresh);

    await expect(manager.requestFocus(cellA, "navigation")).resolves.toBe(true);
    expect(document.activeElement).toBe(fresh);
  });

  it("only lets the latest request receive focus", async () => {
    const scrollToCell = vi.fn();
    const manager = createFocusManager<number, string>({
      isCurrentCell: () => true,
      scrollToCell,
      focusTimeoutMs: 100,
    });

    const firstRequest = manager.requestFocus(cellA, "navigation");
    const secondRequest = manager.requestFocus(cellB, "navigation");
    const firstButton = createButton("first target");
    const secondButton = createButton("second target");

    manager.registerCell(cellA, firstButton);

    await expect(firstRequest).resolves.toBe(false);
    expect(document.activeElement).not.toBe(firstButton);

    manager.registerCell(cellB, secondButton);

    await expect(secondRequest).resolves.toBe(true);
    expect(document.activeElement).toBe(secondButton);
  });

  it("does not focus a cell that is no longer current", async () => {
    let currentCell = cellB;
    const scrollToCell = vi.fn();
    const manager = createFocusManager<number, string>({
      isCurrentCell: (cell) => cell.rowId === currentCell.rowId,
      scrollToCell,
      focusTimeoutMs: 100,
    });
    const staleButton = createButton("stale target");

    const focused = manager.requestFocus(cellA, "navigation");

    await expect(focused).resolves.toBe(false);
    expect(scrollToCell).not.toHaveBeenCalled();

    currentCell = cellA;
    manager.registerCell(cellA, staleButton);

    expect(document.activeElement).not.toBe(staleButton);
  });

  it("does not focus a pending target after the active cell changes", async () => {
    let currentCell = cellA;
    const manager = createFocusManager<number, string>({
      isCurrentCell: (cell) => cell.rowId === currentCell.rowId,
      scrollToCell: vi.fn(),
      focusTimeoutMs: 100,
    });
    const button = createButton("stale pending target");

    const focused = manager.requestFocus(cellA, "navigation");

    currentCell = cellB;
    manager.registerCell(cellA, button);

    await expect(focused).resolves.toBe(false);
    expect(document.activeElement).not.toBe(button);
  });

  it("settles when an asynchronous scroll request rejects", async () => {
    const manager = createFocusManager<number, string>({
      isCurrentCell: () => true,
      scrollToCell: () => Promise.reject(new Error("scroll failed")),
      focusTimeoutMs: 100,
    });

    await expect(manager.requestFocus(cellA, "navigation")).resolves.toBe(false);
  });

  it("falls back to the registered container when a focused cell unmounts", async () => {
    const manager = createFocusManager<number, string>({
      isCurrentCell: () => true,
      focusTimeoutMs: 50,
    });
    const container = createButton("grid");
    const cell = createButton("cell");

    container.tabIndex = -1;
    manager.registerContainer(container);
    const unregisterCell = manager.registerCell(cellA, cell);

    cell.focus();
    expect(document.activeElement).toBe(cell);

    unregisterCell();
    cell.remove();

    await Promise.resolve();

    expect(document.activeElement).toBe(container);
  });

  it("falls back to another registered element before the container", () => {
    const manager = createFocusManager<number, string>({
      isCurrentCell: () => true,
      focusTimeoutMs: 50,
    });
    const container = createButton("grid");
    const first = createButton("first");
    const second = createButton("second");

    container.tabIndex = -1;
    manager.registerContainer(container);
    manager.registerCell(cellA, first);
    const unregisterSecond = manager.registerCell(cellA, second);

    second.focus();
    unregisterSecond();

    expect(document.activeElement).toBe(first);
  });

  it("times out without changing focus when a target never mounts", async () => {
    const manager = createFocusManager<number, string>({
      isCurrentCell: () => true,
      scrollToCell: vi.fn(),
      focusTimeoutMs: 10,
    });

    await expect(manager.requestFocus(cellA, "navigation")).resolves.toBe(false);
    expect(document.activeElement).toBe(document.body);
  });

  it("settles immediately when the scroll request throws", async () => {
    const manager = createFocusManager<number, string>({
      isCurrentCell: () => true,
      scrollToCell: () => {
        throw new Error("scroll failed");
      },
      focusTimeoutMs: 100,
    });

    await expect(manager.requestFocus(cellA, "navigation")).resolves.toBe(false);
  });

  it("cancels a pending request and ignores later registrations when cleared", async () => {
    const manager = createFocusManager<number, string>({
      isCurrentCell: () => true,
      scrollToCell: vi.fn(),
      focusTimeoutMs: 100,
    });
    const button = createButton("late");

    const focused = manager.requestFocus(cellA, "navigation");

    manager.clear();

    await expect(focused).resolves.toBe(false);
    manager.registerCell(cellA, button);

    expect(document.activeElement).not.toBe(button);
    await expect(manager.requestFocus(cellA, "navigation")).resolves.toBe(false);
  });

  it("unregisters cells idempotently and cleans up repeated mount cycles", async () => {
    const manager = createFocusManager<number, string>({
      isCurrentCell: () => true,
      focusTimeoutMs: 50,
    });

    for (let index = 0; index < 3; index += 1) {
      const button = createButton(`cycle-${index}`);
      const unregister = manager.registerCell(cellA, button);

      unregister();
      unregister();

      await expect(manager.requestFocus(cellA, "navigation")).resolves.toBe(false);
    }
  });
});
