import type { DataGrid } from "../../src/types/index.js";

/**
 * Framework-agnostic conformance scenarios. Every adapter implements `ConformanceHarness` with its own
 * components and runs `defineConformance`; all adapters must pass the whole suite.
 *
 * The harness mounts a 3 × 3 grid (row IDs 1–3, column IDs "a", "b", "c") whose cells are rendered by
 * the adapter's own cell primitive, with the column "a" editable through the adapter's editor slot.
 */
export type ConformanceRow = { id: number; a: string; b: string; c: string };

export type MountedConformanceGrid = {
  readonly grid: DataGrid<ConformanceRow, number, string>;
  readonly container: HTMLElement;
  cell(rowId: number, columnId: string): HTMLElement | null;
  /** How many times the adapter rendered this cell (to prove unrelated cells stay quiet). */
  renderCount(rowId: number, columnId: string): number;
  /** Dispatches a keydown on the focused element (or the container). */
  press(key: string, init?: KeyboardEventInit): void;
  /** Removes / re-adds one cell's element like a virtualizer would. */
  unmountCell(rowId: number, columnId: string): Promise<void>;
  mountCell(rowId: number, columnId: string): Promise<void>;
  /** Waits for the adapter's pending reactive updates and microtasks. */
  flush(): Promise<void>;
  destroy(): void;
};

export type ConformanceHarness = {
  mount(options?: {
    readonly validateCellChange?: (change: {
      readonly cell: { readonly rowId: number; readonly columnId: string };
      readonly value: unknown;
    }) => { readonly valid: boolean } | Promise<{ readonly valid: boolean }>;
    readonly onCommit?: (value: unknown) => void;
  }): Promise<MountedConformanceGrid>;
};

type TestApi = {
  readonly describe: (name: string, body: () => void) => void;
  readonly it: (name: string, body: () => Promise<void> | void) => void;
  // oxlint-disable-next-line typescript/no-explicit-any -- vitest's expect is passed through untyped
  readonly expect: (value: unknown) => any;
};

export const CONFORMANCE_ROWS: readonly ConformanceRow[] = [
  { id: 1, a: "a1", b: "b1", c: "c1" },
  { id: 2, a: "a2", b: "b2", c: "c2" },
  { id: 3, a: "a3", b: "b3", c: "c3" },
];

export function defineConformance(name: string, api: TestApi, harness: ConformanceHarness): void {
  const { describe, it, expect } = api;

  describe(`${name}: adapter conformance`, () => {
    it("uses a roving tabindex: the container is the single tab stop until a cell is active", async () => {
      const view = await harness.mount();

      expect(view.container.getAttribute("tabindex")).toBe("0");
      expect(view.cell(1, "a")?.getAttribute("tabindex")).toBe("-1");

      view.grid.selectCell({ rowId: 2, columnId: "b" });
      await view.flush();

      expect(view.container.getAttribute("tabindex")).toBe("-1");
      expect(view.cell(2, "b")?.getAttribute("tabindex")).toBe("0");
      expect(view.cell(1, "a")?.getAttribute("tabindex")).toBe("-1");
      expect(view.cell(2, "b")?.getAttribute("aria-selected")).toBe("true");
      expect(view.cell(2, "b")?.hasAttribute("data-active")).toBe(true);
      expect(view.cell(1, "a")?.getAttribute("aria-selected")).toBe("false");
      view.destroy();
    });

    it("exposes grid roles and cell attributes", async () => {
      const view = await harness.mount();

      expect(view.container.getAttribute("role")).toBe("grid");
      expect(view.cell(1, "a")?.getAttribute("role")).toBe("gridcell");
      view.destroy();
    });

    it("moves focus with the arrow keys and clamps at the boundary", async () => {
      const view = await harness.mount();

      view.grid.selectCell({ rowId: 1, columnId: "a" });
      await view.flush();
      view.cell(1, "a")?.focus();
      view.press("ArrowRight");
      await view.flush();

      expect(document.activeElement).toBe(view.cell(1, "b"));

      view.press("ArrowDown");
      await view.flush();
      expect(document.activeElement).toBe(view.cell(2, "b"));

      view.press("ArrowUp");
      view.press("ArrowUp");
      await view.flush();
      expect(document.activeElement).toBe(view.cell(1, "b"));
      view.destroy();
    });

    it("Shift+Arrow extends the range and only cells whose membership changed re-render", async () => {
      const view = await harness.mount();

      view.grid.selectCell({ rowId: 1, columnId: "a" });
      await view.flush();
      view.cell(1, "a")?.focus();

      const before = {
        a2: view.renderCount(2, "a"),
        c3: view.renderCount(3, "c"),
        b3: view.renderCount(3, "b"),
      };

      view.press("ArrowDown", { shiftKey: true });
      await view.flush();

      expect(view.grid.getRange()?.rowEnd).toBe(2);
      expect(view.cell(2, "a")?.hasAttribute("data-in-range")).toBe(true);
      expect(view.renderCount(2, "a")).toBeGreaterThan(before.a2);
      expect(view.renderCount(3, "c")).toBe(before.c3);
      expect(view.renderCount(3, "b")).toBe(before.b3);
      view.destroy();
    });

    it("a data update re-renders only the changed cell", async () => {
      const view = await harness.mount();
      const before = { b1: view.renderCount(1, "b"), a2: view.renderCount(2, "a") };

      view.grid.patchRows({ upsert: [{ id: 1, a: "a1", b: "changed", c: "c1" }] });
      await view.flush();

      expect(view.cell(1, "b")?.textContent).toContain("changed");
      expect(view.renderCount(1, "b")).toBeGreaterThan(before.b1);
      expect(view.renderCount(2, "a")).toBe(before.a2);
      view.destroy();
    });

    it("Enter starts editing and the editor mounts only in the edited cell", async () => {
      const view = await harness.mount();

      view.grid.selectCell({ rowId: 1, columnId: "a" });
      await view.flush();
      view.cell(1, "a")?.focus();
      view.press("Enter");
      await view.flush();

      expect(view.grid.getState().editing?.cell).toEqual({ rowId: 1, columnId: "a" });
      expect(view.cell(1, "a")?.querySelector("input")).not.toBeNull();
      expect(view.container.querySelectorAll("input")).toHaveLength(1);
      view.destroy();
    });

    it("unmounting the edited cell keeps the session and the remounted editor restores it", async () => {
      const committed: unknown[] = [];
      const view = await harness.mount({ onCommit: (value) => committed.push(value) });

      view.grid.selectCell({ rowId: 1, columnId: "a" });
      const started = view.grid.beginEdit({ rowId: 1, columnId: "a" });

      expect(started.status).toBe("started");

      if (started.status === "started") {
        view.grid.updateDraft(started.session.id, "draft");
      }

      await view.flush();
      await view.unmountCell(1, "a");
      await view.flush();

      // No commit and no cancel on unmount: the Core session survives with its draft.
      expect(view.grid.getState().editing?.draftValue).toBe("draft");
      expect(committed).toEqual([]);

      await view.mountCell(1, "a");
      await view.flush();

      expect(view.cell(1, "a")?.querySelector("input")).not.toBeNull();
      expect((view.cell(1, "a")?.querySelector("input") as HTMLInputElement | null)?.value).toBe(
        "draft",
      );
      view.destroy();
    });

    it("Escape cancels the edit explicitly and returns to the cell", async () => {
      const view = await harness.mount();

      view.grid.selectCell({ rowId: 2, columnId: "a" });
      await view.flush();
      view.cell(2, "a")?.focus();
      view.press("Enter");
      await view.flush();
      (view.cell(2, "a")?.querySelector("input") as HTMLInputElement | null)?.focus();
      view.press("Escape");
      await view.flush();

      expect(view.grid.getState().editing).toBeNull();
      expect(view.cell(2, "a")?.querySelector("input")).toBeNull();
      view.destroy();
    });

    it("a failed paste validation keeps the data and records an error result", async () => {
      const view = await harness.mount({ validateCellChange: () => ({ valid: false }) });

      view.grid.selectCell({ rowId: 1, columnId: "a" });

      const result = await view.grid.pasteText("x\ty");

      expect(result.status).not.toBe("pasted");
      expect(view.grid.getView().rows[0]?.a).toBe("a1");
      expect(view.grid.getView().rows[0]?.b).toBe("b1");
      view.destroy();
    });
  });
}
