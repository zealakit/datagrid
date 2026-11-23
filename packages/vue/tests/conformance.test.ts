// @vitest-environment jsdom
import { createApp, defineComponent, h, nextTick, reactive } from "vue";
import { afterEach, describe, expect, it } from "vitest";
import { CONFORMANCE_ROWS, defineConformance } from "../../dom/tests/conformance/scenarios.js";
import type {
  ConformanceHarness,
  ConformanceRow,
  MountedConformanceGrid,
} from "../../dom/tests/conformance/scenarios.js";
import { getInternal } from "@zealakit/datagrid-dom/shared/internal";
import { DataGridEditor, Grid, GridCell, GridRow, createDataGrid } from "../src/index.js";

const cleanups: (() => void)[] = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) {
    cleanup();
  }
});

const Editor = defineComponent({
  name: "ConformanceEditor",
  props: ["value", "setValue", "commit", "cancel", "registerFocusTarget", "a11y"],
  setup(props) {
    return () =>
      h("input", {
        ...props.a11y.editorProps,
        value: props.value as string,
        ref: props.registerFocusTarget,
        onInput: (event: Event) => props.setValue((event.target as HTMLInputElement).value),
        onKeydown: (event: KeyboardEvent) => {
          if (event.key === "Enter") {
            event.preventDefault();
            event.stopPropagation();
            void props.commit();
          } else if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            void props.cancel();
          }
        },
      });
  },
});

const harness: ConformanceHarness = {
  async mount(options = {}): Promise<MountedConformanceGrid> {
    const rows: ConformanceRow[] = CONFORMANCE_ROWS.map((row) => ({ ...row }));
    const grid = createDataGrid<ConformanceRow, number, string>({
      rows,
      columns: [
        { id: "a", getValue: (row) => row.a, component: Editor as never },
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
    const hidden = reactive(new Set<string>());
    const ids = ["a", "b", "c"];
    const key = (rowId: number, columnId: string): string => `${rowId}:${columnId}`;
    const root = document.createElement("div");

    document.body.append(root);

    const app = createApp({
      render: () =>
        h(Grid, { instance: grid as never, rowCount: 3, columnCount: 3 }, () =>
          CONFORMANCE_ROWS.map((row) =>
            h(GridRow, { key: row.id, rowIndex: row.id }, () =>
              ids
                .filter((columnId) => !hidden.has(key(row.id, columnId)))
                .map((columnId) =>
                  h(
                    GridCell,
                    {
                      key: columnId,
                      rowId: row.id,
                      columnId,
                      "data-testid": `${row.id}:${columnId}`,
                    },
                    {
                      // Compiled templates mark slots stable; do the same so unrelated cells stay quiet.
                      $stable: true,
                      default: ({ state }: { state: { editing: boolean } }) => {
                        counts.set(
                          key(row.id, columnId),
                          (counts.get(key(row.id, columnId)) ?? 0) + 1,
                        );

                        return state.editing
                          ? h(DataGridEditor, { cell: { rowId: row.id, columnId } })
                          : String(store.getCellValue({ rowId: row.id, columnId }));
                      },
                    },
                  ),
                ),
            ),
          ),
        ),
    });

    app.mount(root);
    await nextTick();

    const flush = async (): Promise<void> => {
      await nextTick();
      await new Promise((resolve) => setTimeout(resolve, 0));
      await nextTick();
    };
    const find = (rowId: number, columnId: string): HTMLElement | null =>
      root.querySelector(`[data-testid="${rowId}:${columnId}"]`);

    cleanups.push(() => {
      app.unmount();
      grid.dispose();
      root.remove();
    });

    return {
      grid,
      container: root.firstElementChild as HTMLElement,
      cell: find,
      renderCount: (rowId, columnId) => counts.get(key(rowId, columnId)) ?? 0,
      press(keyName, init = {}) {
        const target = document.activeElement ?? root.firstElementChild;

        target?.dispatchEvent(
          new KeyboardEvent("keydown", { key: keyName, bubbles: true, cancelable: true, ...init }),
        );
      },
      async unmountCell(rowId, columnId) {
        hidden.add(key(rowId, columnId));
        await flush();
      },
      async mountCell(rowId, columnId) {
        hidden.delete(key(rowId, columnId));
        await flush();
      },
      flush,
      destroy() {},
    };
  },
};

defineConformance("Vue", { describe, it, expect }, harness);
