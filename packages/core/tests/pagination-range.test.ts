import { describe, expect, it } from "vitest";
import {
  computePaginationSnapshot,
  createPaginationModule,
  getPaginationRange,
} from "../src/row-model/pagination.js";

describe("getPaginationRange", () => {
  it("returns every page when totalPages fits within slots", () => {
    expect(getPaginationRange(1, 1)).toEqual([1]);
    expect(getPaginationRange(3, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("shows only right ellipsis near the start", () => {
    expect(getPaginationRange(1, 10)).toEqual([1, 2, "ellipsis", 10]);
    expect(getPaginationRange(3, 10)).toEqual([1, 2, 3, 4, "ellipsis", 10]);
    // Single skipped page (2) is rendered directly instead of ellipsis.
    expect(getPaginationRange(4, 10)).toEqual([1, 2, 3, 4, 5, "ellipsis", 10]);
  });

  it("shows both ellipses in the middle", () => {
    expect(getPaginationRange(5, 10)).toEqual([1, "ellipsis", 4, 5, 6, "ellipsis", 10]);
  });

  it("shows only left ellipsis near the end", () => {
    expect(getPaginationRange(7, 10)).toEqual([1, "ellipsis", 6, 7, 8, 9, 10]);
    expect(getPaginationRange(10, 10)).toEqual([1, "ellipsis", 9, 10]);
  });

  it("honors custom siblingCount and boundaryCount", () => {
    expect(getPaginationRange(10, 20, { siblingCount: 2, boundaryCount: 2 })).toEqual([
      1,
      2,
      "ellipsis",
      8,
      9,
      10,
      11,
      12,
      "ellipsis",
      19,
      20,
    ]);
    expect(getPaginationRange(5, 10, { siblingCount: 0, boundaryCount: 1 })).toEqual([
      1,
      "ellipsis",
      5,
      "ellipsis",
      10,
    ]);
  });

  it("clamps invalid page and totalPages inputs safely", () => {
    expect(getPaginationRange(0, 0)).toEqual([1]);
    expect(getPaginationRange(99, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(getPaginationRange(-5, 10)).toEqual([1, 2, "ellipsis", 10]);
  });

  it("caps hostile siblingCount and boundaryCount to prevent OOM", () => {
    const range = getPaginationRange(500, 1000, { siblingCount: 1e9, boundaryCount: 1e308 });

    expect(range.length).toBeLessThanOrEqual(410);
    expect(range[0]).toBe(1);
    expect(range[range.length - 1]).toBe(1000);
  });
});

describe("computePaginationSnapshot", () => {
  it("handles empty datasets cleanly", () => {
    expect(computePaginationSnapshot(3, 10, 0)).toEqual({
      page: 1,
      pageSize: 10,
      totalItems: 0,
      totalPages: 1,
      startIndex: 0,
      endIndex: 0,
      canPrev: false,
      canNext: false,
      pageRange: [1],
    });
  });

  it("computes clamped ranges and indices for client slicing", () => {
    const snap = computePaginationSnapshot(3, 10, 25);

    expect(snap).toMatchObject({
      page: 3,
      pageSize: 10,
      totalItems: 25,
      totalPages: 3,
      startIndex: 20,
      endIndex: 25,
      canPrev: true,
      canNext: false,
    });
  });

  it("clamps page when totalItems shrinks", () => {
    expect(computePaginationSnapshot(5, 10, 12)).toMatchObject({
      page: 2,
      totalPages: 2,
      startIndex: 10,
      endIndex: 12,
      canPrev: true,
      canNext: false,
    });
  });
});

describe("createPaginationModule input hardening", () => {
  it("ignores NaN and Infinity in initial options and commands", () => {
    const mod = createPaginationModule({
      manual: true,
      rowCount: Number.NaN,
      initial: { pageIndex: Number.NaN, pageSize: 10 },
    });
    const instance = mod.init({ invalidateView: () => {} } as never);

    expect(instance.api.getPaginationState()).toMatchObject({
      pageIndex: 0,
      pageSize: 10,
      rowCount: 0,
      pageCount: 1,
    });

    instance.api.setRowCount(25);
    expect(instance.api.getPaginationState().pageCount).toBe(3);

    instance.api.setPageIndex(Number.NaN);
    expect(instance.api.getPaginationState().pageIndex).toBe(0);

    instance.api.setRowCount(Number.POSITIVE_INFINITY);
    expect(instance.api.getPaginationState().rowCount).toBe(25);

    instance.api.setPageIndex(2);
    expect(instance.api.getPaginationState().pageIndex).toBe(2);
  });
});
