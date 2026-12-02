import { describe, expect, it } from "vitest";
import { createCellAddress } from "../src/foundation/index.js";
import { GridError, GridRangeError } from "../src/index.js";
import { createGridStore } from "../src/grid/index.js";
import type { GridColumn } from "../src/index.js";

type Row = { id: number; v: string };

const columns: readonly GridColumn<Row, string>[] = [{ id: "v", getValue: (r) => r.v }];

function create(rows: Row[] = [{ id: 1, v: "a" }]) {
  return createGridStore<Row, number, string>({ rows, columns, getRowId: (r) => r.id });
}

function catchError(fn: () => void): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }

  return undefined;
}

describe("GridError", () => {
  it("rejects duplicate IDs with codes and details, never IDs in the message", () => {
    const error = catchError(() =>
      create([
        { id: 7, v: "a" },
        { id: 7, v: "b" },
      ]),
    ) as GridError;

    expect(error).toBeInstanceOf(GridError);
    expect(error.code).toBe("DG0001");
    expect(error.details).toEqual({ index: 1, rowId: 7 });
    expect(error.message).not.toContain("7");
  });

  it("reports an unknown cell with DG0006", () => {
    const error = catchError(() => create().selectCell(createCellAddress(99, "v"))) as GridError;

    expect(error.code).toBe("DG0006");
    expect(error.details).toEqual({ rowId: 99, columnId: "v" });
  });

  it("reports selection during edit with DG0005 and disposal with DG0003", () => {
    const store = create();

    store.selectCell(createCellAddress(1, "v"));
    store.beginEdit(createCellAddress(1, "v"));

    expect((catchError(() => store.selectCell(null)) as GridError).code).toBe("DG0005");

    const other = create();

    other.dispose();
    expect((catchError(() => other.selectCell(null)) as GridError).code).toBe("DG0003");
  });

  it("keeps RangeError for invalid sizes", () => {
    const error = catchError(() =>
      createGridStore<Row, number, string>({
        rows: [{ id: 1, v: "a" }],
        columns,
        getRowId: (r) => r.id,
        sizing: { defaultColumnWidth: -1 },
      }),
    ) as GridRangeError;

    expect(error).toBeInstanceOf(RangeError);
    expect(error).toBeInstanceOf(GridRangeError);
    expect(error.code).toBe("DG0008");
  });

  it("preserves a cause", () => {
    const cause = new Error("root");

    expect(new GridError("DG0003", "x", { cause }).cause).toBe(cause);
  });
});
