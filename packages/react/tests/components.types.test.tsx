import { describe, expect, it } from "vitest";
import { createDataGrid, Grid } from "../src/index.js";
import type { GridProps } from "../src/index.js";

type Person = { id: number; name: string };

const rows: readonly Person[] = [{ id: 1, name: "Ada" }];
const grid = createDataGrid<Person, number, string>({
  rows,
  columns: [{ id: "name", getValue: (row) => row.name }],
  getRowId: (row) => row.id,
});

describe("Base Component prop types", () => {
  it("accepts instance as the root prop", () => {
    const instanceProps = { instance: grid } satisfies GridProps<Person, number, string>;

    expect(instanceProps.instance).toBe(grid);

    const element = <Grid {...instanceProps} />;

    expect(element).toBeTruthy();
  });

  it("requires an instance", () => {
    // @ts-expect-error - an instance is required
    const missing = {} satisfies GridProps<Person, number, string>;

    void missing;
  });
});
