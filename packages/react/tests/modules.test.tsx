// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { createDataGrid, useDataGridModule } from "../src/index.js";
import type { DataGridModule } from "../src/index.js";

afterEach(cleanup);

type Row = { id: number; name: string };

const rows: Row[] = [
  { id: 1, name: "Ada" },
  { id: 2, name: "Grace" },
];

type CounterApi = { increment(): void };

function counter(): DataGridModule<Row, number, string, CounterApi, number> {
  return {
    name: "counter",
    init(kernel) {
      let value = 0;
      const listeners = new Set<() => void>();

      return {
        api: {
          increment() {
            value += 1;
            kernel.notifyCells([{ rowId: 1, columnId: "name" }]);
            listeners.forEach((listener) => listener());
          },
        },
        getState: () => value,
        subscribe(listener) {
          listeners.add(listener);

          return () => listeners.delete(listener);
        },
      };
    },
  };
}

function createGrid(modules: readonly DataGridModule<Row, number, string, any, any>[]) {
  return createDataGrid<Row, number, string>({
    rows,
    columns: [{ id: "name", getValue: (row) => row.name }],
    getRowId: (row) => row.id,
    modules,
  });
}

describe("createDataGrid modules", () => {
  it("gives modules a public kernel and exposes them through getModule", () => {
    let seen: { rowIds: readonly number[]; editable: boolean } | undefined;
    const grid = createGrid([
      {
        name: "probe",
        init(kernel) {
          seen = {
            rowIds: kernel.getView().rowIds,
            editable: kernel.getCapabilities().editable,
          };

          return { api: { ok: true } };
        },
      },
    ]);

    expect(grid.getModule<{ ok: boolean }>("probe")?.api.ok).toBe(true);
    expect(grid.getModule("missing")).toBeUndefined();
    expect(seen?.editable).toBe(true);
  });

  it("re-renders a component when the module state changes", () => {
    const grid = createGrid([counter()]);

    function View() {
      const module = useDataGridModule<CounterApi, number>(grid, "counter");

      return <button onClick={() => module?.api.increment()}>{String(module?.state)}</button>;
    }

    render(<View />);
    expect(screen.getByRole("button").textContent).toBe("0");

    act(() => {
      grid.getModule<CounterApi>("counter")?.api.increment();
    });

    expect(screen.getByRole("button").textContent).toBe("1");
  });

  it("rejects duplicate names and disposes modules with the grid", () => {
    expect(() => createGrid([counter(), counter()])).toThrow(/Duplicate module name/);

    let disposed = false;
    const grid = createGrid([
      { name: "d", init: () => ({ api: {}, onDispose: () => (disposed = true) }) },
    ]);

    grid.dispose();
    expect(disposed).toBe(true);
  });

  it("maps public changes to core writes through the kernel", async () => {
    let commit: ((changes: never[]) => Promise<unknown>) | undefined;
    const written: unknown[] = [];
    const grid = createDataGrid<Row, number, string>({
      rows,
      columns: [{ id: "name", getValue: (row) => row.name }],
      getRowId: (row) => row.id,
      commitCellChanges: (changes) => {
        written.push(...changes.map((change) => change.value));
      },
      modules: [
        {
          name: "writer",
          init(kernel) {
            commit = kernel.commitCellChanges as never;

            return { api: {} };
          },
        },
      ],
    });
    const column = grid.columns[0];

    await expect(
      commit?.([
        {
          cell: { rowId: 1, columnId: "name" },
          row: rows[0],
          column,
          previousValue: "Ada",
          value: "Z",
        },
      ] as never[]),
    ).resolves.toEqual({ status: "committed" });
    expect(written).toEqual(["Z"]);
  });
});
