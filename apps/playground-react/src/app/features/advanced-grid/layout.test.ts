import { describe, expect, it } from "vitest";
import type { AdvancedColumnId } from "./model";
import {
  ALL_FEATURE_TOGGLES,
  DEFAULT_FEATURES,
  FEATURE_GROUPS,
  frozenColumnLeft,
  frozenColumnOffsets,
  frozenRowOffsets,
  frozenRowTop,
  withFeature,
  withFrozenCount,
} from "./layout";

const heights = new Map([
  [1, 40],
  [2, 44],
  [3, 38],
]);

const rowIds = [1, 2, 3];

const widths = new Map<AdvancedColumnId, number>([
  ["name", 180],
  ["age", 84],
  ["email", 240],
]);

const columnIds: readonly AdvancedColumnId[] = ["name", "age", "email"];

describe("frozen row offsets", () => {
  it("starts below the header and stacks frozen rows", () => {
    const offsets = frozenRowOffsets(rowIds, heights, 38, 2);

    expect(offsets.get(1)).toBe(38);
    expect(offsets.get(2)).toBe(78);
    expect(offsets.has(3)).toBe(false);
  });

  it("only freezes the requested number of rows", () => {
    expect([...frozenRowOffsets(rowIds, heights, 38, 0).keys()]).toEqual([]);
    expect([...frozenRowOffsets(rowIds, heights, 38, 1).keys()]).toEqual([1]);
  });

  it("returns null for rows outside the frozen prefix", () => {
    expect(frozenRowTop([1], new Map([[1, 40]]), 38, 1)).toBe(38);
    expect(frozenRowTop([1], new Map([[1, 40]]), 38, 2)).toBeNull();
  });

  it("uses the previous frozen row height for the second row", () => {
    expect(frozenRowTop([1, 2], new Map([[1, 40]]), 38, 2)).toBe(78);
  });

  it("stops when a height is unknown instead of guessing", () => {
    const offsets = frozenRowOffsets([1, 2], new Map(), 38, 2);

    expect(offsets.get(1)).toBe(38);
    expect(offsets.has(2)).toBe(false);
  });
});

describe("frozen column offsets", () => {
  it("starts after the row-header gutter", () => {
    const offsets = frozenColumnOffsets(columnIds, widths, 54, 2);

    expect(offsets.get("name")).toBe(54);
    expect(offsets.get("age")).toBe(234);
    expect(offsets.has("email")).toBe(false);
  });

  it("drops the gutter offset when row headers are hidden", () => {
    expect(frozenColumnOffsets(columnIds, widths, 0, 1).get("name")).toBe(0);
  });

  it("returns null for columns outside the frozen prefix", () => {
    expect(frozenColumnLeft(columnIds, widths, 54, "email")).toBeNull();
    expect(frozenColumnLeft(columnIds, widths, 54, "name")).toBe(54);
    // Only the preceding frozen width is needed for the second frozen column.
    expect(frozenColumnLeft([...columnIds], new Map([["name", 180]]), 54, "age")).toBe(234);
  });
});

describe("feature flags", () => {
  const toggleKeys = ALL_FEATURE_TOGGLES.map((toggle) => toggle.key);

  it("exposes a control for every boolean feature flag exactly once", () => {
    const booleanKeys = Object.keys(DEFAULT_FEATURES).filter(
      (key) => key !== "frozenRows" && key !== "frozenColumns",
    );

    expect([...toggleKeys].sort()).toEqual([...booleanKeys].sort());
    expect(new Set(toggleKeys).size).toBe(toggleKeys.length);
  });

  it("groups every control under a titled section", () => {
    expect(FEATURE_GROUPS.length).toBeGreaterThan(0);

    for (const group of FEATURE_GROUPS) {
      expect(group.title.length).toBeGreaterThan(0);
      expect(group.toggles.length).toBeGreaterThan(0);
    }
  });

  it("starts fully featured and unfrozen", () => {
    expect(DEFAULT_FEATURES.frozenRows).toBe(0);
    expect(DEFAULT_FEATURES.frozenColumns).toBe(0);

    for (const toggle of ALL_FEATURE_TOGGLES) {
      expect(DEFAULT_FEATURES[toggle.key]).toBe(true);
    }
  });

  it("updates flags immutably", () => {
    const next = withFeature(DEFAULT_FEATURES, "editing", false);

    expect(next.editing).toBe(false);
    expect(DEFAULT_FEATURES.editing).toBe(true);
    expect(next.copy).toBe(true);

    const frozen = withFrozenCount(next, "frozenRows", 2);

    expect(frozen.frozenRows).toBe(2);
    expect(next.frozenRows).toBe(0);
  });
});
