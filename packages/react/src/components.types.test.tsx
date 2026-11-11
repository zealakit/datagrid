import { describe, expect, it } from "vitest";
import { createDataGrid, Grid } from "./index";
import type { GridProps } from "./index";

type Person = { id: number; name: string };

const rows: readonly Person[] = [{ id: 1, name: "Ada" }];
const grid = createDataGrid<Person, number, string>({
  rows,
  columns: [{ id: "name", getValue: (row) => row.name }],
  getRowId: (row) => row.id,
});

describe("Base Component prop types", () => {
  it("accepts instance as the primary root prop and grid as a deprecated alias", () => {
    const instanceProps = { instance: grid } satisfies GridProps<Person, number, string>;
    const legacyProps = { grid } satisfies GridProps<Person, number, string>;

    expect(instanceProps.instance).toBe(grid);
    expect(legacyProps.grid).toBe(grid);

    const element = <Grid {...instanceProps} />;
    const legacyElement = <Grid {...legacyProps} />;

    expect(element).toBeTruthy();
    expect(legacyElement).toBeTruthy();
  });

  it("rejects mixing instance and grid or omitting both", () => {
    // @ts-expect-error - instance and grid are mutually exclusive
    const mixed = { instance: grid, grid } satisfies GridProps<Person, number, string>;
    // @ts-expect-error - one instance source is required
    const missing = {} satisfies GridProps<Person, number, string>;
    // @ts-expect-error - the component rejects both at once
    const mixedElement = <Grid instance={grid} grid={grid} />;

    void mixed;
    void missing;
    void mixedElement;
  });
});
