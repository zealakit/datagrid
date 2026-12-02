// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setDiagnosticsSink } from "../src/diagnostics/diagnostics.js";
import {
  DataGrid,
  createDataGrid,
  isDataGridError,
  isDataGridNoop,
  isDataGridSuccess,
} from "../src/index.js";

type Row = { id: number; name: string };

const rows: Row[] = [{ id: 1, name: "Ada" }];

let messages: string[] = [];
let restore: () => void = () => {};

beforeEach(() => {
  messages = [];
  restore = setDiagnosticsSink((message) => messages.push(message));
});

afterEach(() => {
  cleanup();
  restore();
});

function make(extra: Record<string, unknown> = {}) {
  return createDataGrid<Row, number, string>({
    rows,
    columns: [{ id: "name", getValue: (row) => row.name }],
    getRowId: (row) => row.id,
    ...extra,
  });
}

describe("development diagnostics", () => {
  it("warns once when history is enabled without commitCellChanges", () => {
    make({ history: { enabled: true } });
    make({ history: { enabled: true } });

    expect(messages.filter((m) => m.includes("History is enabled"))).toHaveLength(2);
    // Deduped per instance, not globally.
    const grid = make({ history: { enabled: true } });

    grid.updateView({ rows: [...rows] });
    expect(messages.filter((m) => m.includes("History is enabled"))).toHaveLength(3);
  });

  it("warns when getRowId changes for the same row object", () => {
    let salt = 0;
    const grid = createDataGrid<Row, number, string>({
      rows,
      columns: [{ id: "name", getValue: (row) => row.name }],
      getRowId: (row) => row.id + salt,
    });

    salt = 100;
    grid.updateView({ rows: [...rows] });
    grid.updateView({ rows: [...rows] });

    expect(messages.filter((m) => m.includes("different ID for the same row"))).toHaveLength(1);
  });

  it("warns when the columns array changes identity every render", () => {
    function App({ tick }: { tick: number }) {
      return (
        <DataGrid
          rows={rows}
          columns={[{ id: "name", header: "Name", accessorKey: "name" }]}
          getRowId={(row) => row.id}
          data-tick={tick}
        />
      );
    }

    const view = render(<App tick={0} />);

    for (let tick = 1; tick <= 4; tick += 1) {
      view.rerender(<App tick={tick} />);
    }

    expect(messages.filter((m) => m.includes("columns array changes identity"))).toHaveLength(1);
  });
});

describe("result vocabulary", () => {
  it("classifies success and no-op results", () => {
    expect(isDataGridSuccess({ status: "committed" })).toBe(true);
    expect(isDataGridSuccess({ status: "stale" })).toBe(false);
    expect(isDataGridNoop({ status: "unchanged" })).toBe(true);
    expect(isDataGridNoop({ status: "disabled" })).toBe(false);
  });

  it("recognizes grid errors by their stable code", () => {
    let caught: unknown;

    try {
      make().selectCell({ rowId: 99, columnId: "name" });
    } catch (error) {
      caught = error;
    }

    expect(isDataGridError(caught)).toBe(true);
    expect((caught as { code: string }).code).toBe("DG0006");
    expect(isDataGridError(new Error("x"))).toBe(false);
  });
});
