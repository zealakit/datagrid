import { describe, expect, expectTypeOf, it } from "vitest";
import type { CellAddress } from "../src/foundation/index.js";
import { cellAddressesEqual, createCellAddress } from "../src/foundation/index.js";

describe("cell identity", () => {
  it("creates an immutable address from row and column IDs", () => {
    const address = createCellAddress(42, "name");

    expect(address).toEqual({ rowId: 42, columnId: "name" });
    expect(Object.isFrozen(address)).toBe(true);
  });

  it("preserves ID types through inference", () => {
    const address = createCellAddress(42, "name");

    expectTypeOf(address).toEqualTypeOf<CellAddress<number, string>>();
  });

  it("treats separately created addresses with the same IDs as equal", () => {
    const first = createCellAddress("row-1", "name");
    const second = createCellAddress("row-1", "name");

    expect(first).not.toBe(second);
    expect(cellAddressesEqual(first, second)).toBe(true);
  });

  it("distinguishes different rows", () => {
    expect(
      cellAddressesEqual(createCellAddress("row-1", "name"), createCellAddress("row-2", "name")),
    ).toBe(false);
  });

  it("distinguishes different columns", () => {
    expect(
      cellAddressesEqual(createCellAddress("row-1", "name"), createCellAddress("row-1", "email")),
    ).toBe(false);
  });

  it("handles null and missing addresses", () => {
    const address = createCellAddress(1, "name");

    expect(cellAddressesEqual(null, null)).toBe(true);
    expect(cellAddressesEqual(address, null)).toBe(false);
    expect(cellAddressesEqual(null, address)).toBe(false);
  });

  it("uses SameValueZero semantics for primitive edge cases", () => {
    expect(
      cellAddressesEqual(
        createCellAddress(Number.NaN, "name"),
        createCellAddress(Number.NaN, "name"),
      ),
    ).toBe(true);
    expect(cellAddressesEqual(createCellAddress(-0, "name"), createCellAddress(0, "name"))).toBe(
      true,
    );
  });

  it("supports symbol IDs", () => {
    const rowId = Symbol("row");
    const address = createCellAddress(rowId, "name");

    expect(address.rowId).toBe(rowId);
  });

  it("uses reference identity for object IDs", () => {
    const rowId = { value: 1 };
    const equalShapeDifferentReference = { value: 1 };

    expect(
      cellAddressesEqual(createCellAddress(rowId, "name"), createCellAddress(rowId, "name")),
    ).toBe(true);
    expect(
      cellAddressesEqual(
        createCellAddress(rowId, "name"),
        createCellAddress(equalShapeDifferentReference, "name"),
      ),
    ).toBe(false);
  });
});
