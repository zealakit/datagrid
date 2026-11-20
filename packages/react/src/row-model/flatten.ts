import { flattenSubRows as coreFlattenSubRows } from "@zealakit/datagrid-core/row-model";

/**
 * Flattens nested rows (`getSubRows`) into the flat list the tree module reads. Parents come
 * before their children; `parentIds` maps each row ID to its parent ID (`null` for roots), so
 * `tree({ getParentId })` can look it up. Cycles are cut.
 */
export function flattenSubRows<TRow, TRowId>(
  roots: readonly TRow[],
  getSubRows: (row: TRow) => readonly TRow[] | undefined,
  getRowId: (row: TRow, index: number) => TRowId,
): { readonly rows: TRow[]; readonly parentIds: ReadonlyMap<TRowId, TRowId | null> } {
  return coreFlattenSubRows(roots, getSubRows, getRowId);
}
