import { describe, expectTypeOf, it } from "vitest";
import { createDataGrid } from "../src/index.js";

type Person = { id: number; name: string; age: number };

describe("createDataGrid type inference", () => {
  it("infers row, row id and column id types from options", () => {
    const grid = createDataGrid({
      rows: [] as Person[],
      columns: [
        { id: "name" as const, getValue: (row: Person) => row.name },
        { id: "age" as const, getValue: (row: Person) => row.age },
      ],
      getRowId: (row: Person) => row.id,
    });

    expectTypeOf(grid.selectCell)
      .parameter(0)
      .toEqualTypeOf<{ readonly rowId: number; readonly columnId: "name" | "age" } | null>();
    expectTypeOf(grid.getColumnWidth).parameter(0).toEqualTypeOf<"name" | "age">();
    expectTypeOf(grid.getRowHeight).parameter(0).toEqualTypeOf<number>();
  });

  it("rejects a column id outside the declared union", () => {
    const grid = createDataGrid({
      rows: [] as Person[],
      columns: [{ id: "name" as const, getValue: (row: Person) => row.name }],
      getRowId: (row: Person) => row.id,
    });

    // @ts-expect-error - "missing" is not a column id
    grid.getColumnWidth("missing");
  });
});
