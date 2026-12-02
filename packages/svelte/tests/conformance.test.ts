// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { CONFORMANCE_ROWS, defineConformance } from "../../dom/tests/conformance/scenarios.js";
import type {
  ConformanceHarness,
  ConformanceRow,
  MountedConformanceGrid,
} from "../../dom/tests/conformance/scenarios.js";
import { getInternal } from "@zealakit/datagrid-dom/shared/internal";
import {
  createDataGrid,
  dataGridCellAction,
  dataGridContainer,
  getDataGridEditorBindings,
} from "../src/index.js";

const cleanups: (() => void)[] = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) {
    cleanup();
  }
});

/** Stands in for a `.svelte` editor component: it renders an input from the adapter's editor bindings. */
function renderEditor(
  host: HTMLElement,
  bindings: NonNullable<ReturnType<typeof getDataGridEditorBindings>>,
): void {
  const input = document.createElement("input");
  const { props } = bindings;

  input.value = String(props.value ?? "");
  for (const [name, value] of Object.entries(props.a11y.editorProps)) {
    input.setAttribute(name, String(value));
  }
  input.addEventListener("input", () => props.setValue(input.value));
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      void props.commit();
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      void props.cancel();
    }
  });
  host.replaceChildren(input);
  props.registerFocusTarget(input);
}

const harness: ConformanceHarness = {
  async mount(options = {}): Promise<MountedConformanceGrid> {
    const rows: ConformanceRow[] = CONFORMANCE_ROWS.map((row) => ({ ...row }));
    const grid = createDataGrid<ConformanceRow, number, string>({
      rows,
      columns: [
        { id: "a", getValue: (row) => row.a, component: (() => null) as never },
        { id: "b", getValue: (row) => row.b },
        { id: "c", getValue: (row) => row.c },
      ],
      getRowId: (row) => row.id,
      commitEdit: (context) => {
        options.onCommit?.(context.value);
      },
      commitCellChanges: async () => {},
      ...(options.validateCellChange
        ? { validateCellChange: options.validateCellChange as never }
        : {}),
    });
    const store = getInternal(grid).store;
    const counts = new Map<string, number>();
    const key = (rowId: number, columnId: string): string => `${rowId}:${columnId}`;
    const container = document.createElement("div");
    const destroyers = new Map<string, () => void>();
    const rowElements = new Map<number, HTMLElement>();

    document.body.append(container);

    const containerAction = dataGridContainer(container, { grid, rowCount: 3, columnCount: 3 });

    const mountCell = (rowId: number, columnId: string): void => {
      const rowElement = rowElements.get(rowId) as HTMLElement;
      const element = document.createElement("div");

      element.dataset.testid = key(rowId, columnId);
      rowElement.append(element);

      const action = dataGridCellAction(element, {
        grid,
        cell: { rowId, columnId },
        onApply(snapshot) {
          counts.set(key(rowId, columnId), (counts.get(key(rowId, columnId)) ?? 0) + 1);

          const bindings = snapshot.editing
            ? getDataGridEditorBindings(grid, { rowId, columnId })
            : null;

          if (bindings) {
            // Re-render the editor only when it is not showing yet (the draft lives in the input).
            if (!element.querySelector("input")) {
              renderEditor(element, bindings);
            }
          } else {
            element.textContent = String(store.getCellValue({ rowId, columnId }));
          }
        },
      });

      destroyers.set(key(rowId, columnId), () => {
        action.destroy?.();
        element.remove();
      });
    };

    for (const row of CONFORMANCE_ROWS) {
      const rowElement = document.createElement("div");

      rowElement.setAttribute("role", "row");
      rowElement.setAttribute("aria-rowindex", String(row.id));
      container.append(rowElement);
      rowElements.set(row.id, rowElement);

      for (const columnId of ["a", "b", "c"]) {
        mountCell(row.id, columnId);
      }
    }

    cleanups.push(() => {
      for (const destroy of destroyers.values()) {
        destroy();
      }

      containerAction.destroy?.();
      grid.dispose();
      container.remove();
    });

    return {
      grid,
      container,
      cell: (rowId, columnId) => container.querySelector(`[data-testid="${rowId}:${columnId}"]`),
      renderCount: (rowId, columnId) => counts.get(key(rowId, columnId)) ?? 0,
      press(keyName, init = {}) {
        (document.activeElement ?? container).dispatchEvent(
          new KeyboardEvent("keydown", { key: keyName, bubbles: true, cancelable: true, ...init }),
        );
      },
      async unmountCell(rowId, columnId) {
        destroyers.get(key(rowId, columnId))?.();
        destroyers.delete(key(rowId, columnId));
      },
      async mountCell(rowId, columnId) {
        mountCell(rowId, columnId);
      },
      async flush() {
        await new Promise((resolve) => setTimeout(resolve, 0));
      },
      destroy() {},
    };
  },
};

defineConformance("Svelte", { describe, it, expect }, harness);
