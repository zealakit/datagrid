import { describe, expect, it } from "vitest";
import { parseCellAddress } from "./grid-interactions";

describe("cell address parsing", () => {
  it("reads a valid stable address", () => {
    expect(parseCellAddress({ rowId: "12", columnId: "salary" })).toEqual({
      rowId: 12,
      columnId: "salary",
    });
  });

  it("rejects missing, non-numeric, and unknown columns", () => {
    expect(parseCellAddress({ columnId: "name" })).toBeNull();
    expect(parseCellAddress({ rowId: "1" })).toBeNull();
    expect(parseCellAddress({ rowId: "0", columnId: "name" })).toBeNull();
    expect(parseCellAddress({ rowId: "1.5", columnId: "name" })).toBeNull();
    expect(parseCellAddress({ rowId: "abc", columnId: "name" })).toBeNull();
    expect(parseCellAddress({ rowId: "1", columnId: "not-a-column" })).toBeNull();
  });
});
