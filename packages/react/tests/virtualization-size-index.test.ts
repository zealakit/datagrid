import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createSizeIndex } from "../src/virtualization/size-index.js";

function naiveOffsets(sizes: readonly number[]): number[] {
  const offsets = [0];

  for (const size of sizes) {
    offsets.push((offsets[offsets.length - 1] as number) + size);
  }

  return offsets;
}

function naiveIndexAt(sizes: readonly number[], offset: number): number {
  if (sizes.length === 0) {
    return -1;
  }

  const offsets = naiveOffsets(sizes);
  let found = 0;

  for (let index = 0; index < sizes.length; index += 1) {
    if ((offsets[index] as number) <= offset) {
      found = index;
    }
  }

  return found;
}

describe("size index (Fenwick tree)", () => {
  it("handles an empty index", () => {
    const index = createSizeIndex(0, () => 10);

    expect(index.total()).toBe(0);
    expect(index.indexAt(5)).toBe(-1);
    expect(index.offsetOf(0)).toBe(0);
  });

  it("matches naive prefix sums after random updates", () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 1, max: 200 }), { minLength: 1, maxLength: 120 }),
        fc.array(fc.tuple(fc.nat(), fc.integer({ min: 1, max: 200 })), { maxLength: 40 }),
        fc.array(fc.integer({ min: -10, max: 30_000 }), { maxLength: 30 }),
        (initial, updates, probes) => {
          const sizes = [...initial];
          const index = createSizeIndex(sizes.length, (position) => sizes[position] as number);

          for (const [rawPosition, size] of updates) {
            const position = rawPosition % sizes.length;
            const delta = index.setSize(position, size);

            expect(delta).toBe(size - (sizes[position] as number));
            sizes[position] = size;
          }

          const offsets = naiveOffsets(sizes);

          expect(index.total()).toBe(offsets[sizes.length]);

          for (let position = 0; position <= sizes.length; position += 1) {
            expect(index.offsetOf(position)).toBe(offsets[position]);
          }

          for (const probe of probes) {
            expect(index.indexAt(probe)).toBe(naiveIndexAt(sizes, probe));
          }
        },
      ),
    );
  });

  it("ignores unchanged sizes and clamps past the end", () => {
    const index = createSizeIndex(3, () => 10);

    expect(index.setSize(1, 10)).toBe(0);
    expect(index.indexAt(1000)).toBe(2);
    expect(index.offsetOf(99)).toBe(30);
  });
});
