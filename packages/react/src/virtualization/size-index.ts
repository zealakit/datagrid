/**
 * Prefix-sum index over item sizes (rows or columns) backed by a Fenwick tree: O(log n) offset
 * lookup, offset-to-index search and single-size updates. Indices are positions in the current
 * order; callers map stable IDs to indices and rebuild when the order changes.
 */
export type SizeIndex = {
  readonly count: number;
  /** Total size of all items. */
  total(): number;
  /** Size of one item. */
  sizeAt(index: number): number;
  /** Start offset of an item (sum of the sizes before it); `count` returns the total. */
  offsetOf(index: number): number;
  /** Index of the item containing `offset`, clamped to `[0, count - 1]` (`-1` when empty). */
  indexAt(offset: number): number;
  /** Updates one size; returns the delta applied (0 when unchanged). */
  setSize(index: number, size: number): number;
};

export function createSizeIndex(count: number, getSize: (index: number) => number): SizeIndex {
  const sizes = new Float64Array(count);
  const tree = new Float64Array(count + 1);
  let sum = 0;

  for (let index = 0; index < count; index += 1) {
    const size = getSize(index);

    sizes[index] = size;
    tree[index + 1] = size;
    sum += size;
  }

  // O(n) build: push each partial sum to its parent.
  for (let node = 1; node <= count; node += 1) {
    const parent = node + (node & -node);

    if (parent <= count) {
      tree[parent] = (tree[parent] as number) + (tree[node] as number);
    }
  }

  let highestBit = 1;

  while (highestBit * 2 <= count) {
    highestBit *= 2;
  }

  return {
    count,
    total: () => sum,
    sizeAt: (index) => sizes[index] as number,
    offsetOf(index) {
      let result = 0;

      for (let node = Math.min(index, count); node > 0; node -= node & -node) {
        result += tree[node] as number;
      }

      return result;
    },
    indexAt(offset) {
      if (count === 0) {
        return -1;
      }

      if (offset <= 0) {
        return 0;
      }

      let position = 0;
      let remaining = offset;

      for (let step = highestBit; step > 0; step >>= 1) {
        const next = position + step;

        if (next <= count && (tree[next] as number) <= remaining) {
          position = next;
          remaining -= tree[next] as number;
        }
      }

      return Math.min(position, count - 1);
    },
    setSize(index, size) {
      const delta = size - (sizes[index] as number);

      if (delta === 0) {
        return 0;
      }

      sizes[index] = size;
      sum += delta;

      for (let node = index + 1; node <= count; node += node & -node) {
        tree[node] = (tree[node] as number) + delta;
      }

      return delta;
    },
  };
}
