// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { memo, useState } from "react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { CONFORMANCE_ROWS, defineConformance } from "../../dom/tests/conformance/scenarios.js";
import type {
  ConformanceHarness,
  ConformanceRow,
  MountedConformanceGrid,
} from "../../dom/tests/conformance/scenarios.js";
import {
  DataGridEditor,
  createDataGrid,
  useDataGridCell,
  useDataGridContainer,
  useDataGridKeyboard,
  useDataGridRangeSelection,
} from "../src/index.js";
import type { DataGrid, DataGridEditorProps } from "../src/index.js";

afterEach(cleanup);

function Editor(props: DataGridEditorProps<ConformanceRow, number, string>): ReactElement {
  return (
    <input
      {...props.a11y.editorProps}
      ref={props.registerFocusTarget}
      value={String(props.value ?? "")}
      onChange={(event) => props.setValue(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          event.stopPropagation();
          void props.commit();
        } else if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          props.cancel();
        }
      }}
    />
  );
}

const harness: ConformanceHarness = {
  async mount(options = {}): Promise<MountedConformanceGrid> {
    const rows: ConformanceRow[] = CONFORMANCE_ROWS.map((row) => ({ ...row }));
    const grid = createDataGrid<ConformanceRow, number, string>({
      rows,
      columns: [
        { id: "a", getValue: (row) => row.a, component: Editor },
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
    const counts = new Map<string, number>();
    const key = (rowId: number, columnId: string): string => `${rowId}:${columnId}`;
    let setHidden: (
      update: (hidden: ReadonlySet<string>) => ReadonlySet<string>,
    ) => void = () => {};

    const Cell = memo(function Cell({
      rowId,
      columnId,
    }: {
      rowId: number;
      columnId: string;
    }): ReactElement {
      const cell = { rowId, columnId };
      const { editing, cellProps } = useDataGridCell(grid, cell);

      counts.set(key(rowId, columnId), (counts.get(key(rowId, columnId)) ?? 0) + 1);

      return (
        <div {...cellProps} data-testid={`${rowId}:${columnId}`}>
          {editing ? (
            <DataGridEditor grid={grid} cell={cell} />
          ) : (
            String(
              (
                grid.getView().rows.find((row) => row.id === rowId) as unknown as Record<
                  string,
                  unknown
                >
              )[columnId],
            )
          )}
        </div>
      );
    });

    function App(): ReactElement {
      const [hidden, update] = useState<ReadonlySet<string>>(new Set());
      const { gridProps } = useDataGridContainer(grid, { rowCount: 3, columnCount: 3 });
      const onKeyDown = useDataGridKeyboard(grid);
      const { selectionProps } = useDataGridRangeSelection(grid);

      setHidden = (change) => update(change);

      return (
        <div {...gridProps} onKeyDown={onKeyDown} onPointerDown={selectionProps.onPointerDown}>
          {CONFORMANCE_ROWS.map((row) => (
            <div key={row.id} role="row" aria-rowindex={row.id}>
              {["a", "b", "c"]
                .filter((columnId) => !hidden.has(key(row.id, columnId)))
                .map((columnId) => (
                  <Cell key={columnId} rowId={row.id} columnId={columnId} />
                ))}
            </div>
          ))}
        </div>
      );
    }

    const view = render(<App />);
    const flush = async (): Promise<void> => {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    };

    return {
      grid: grid as DataGrid<ConformanceRow, number, string>,
      container: view.container.firstElementChild as HTMLElement,
      cell: (rowId, columnId) =>
        view.container.querySelector(`[data-testid="${rowId}:${columnId}"]`),
      renderCount: (rowId, columnId) => counts.get(key(rowId, columnId)) ?? 0,
      press(keyName, init = {}) {
        const target = document.activeElement ?? view.container.firstElementChild;

        act(() => {
          target?.dispatchEvent(
            new KeyboardEvent("keydown", {
              key: keyName,
              bubbles: true,
              cancelable: true,
              ...init,
            }),
          );
        });
      },
      async unmountCell(rowId, columnId) {
        act(() => setHidden((hidden) => new Set(hidden).add(key(rowId, columnId))));
        await flush();
      },
      async mountCell(rowId, columnId) {
        act(() =>
          setHidden((hidden) => {
            const next = new Set(hidden);

            next.delete(key(rowId, columnId));

            return next;
          }),
        );
        await flush();
      },
      flush,
      destroy() {
        grid.dispose();
      },
    };
  },
};

defineConformance("React", { describe, it, expect }, harness);
