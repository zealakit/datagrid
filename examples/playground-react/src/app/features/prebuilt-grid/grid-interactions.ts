/**
 * Playground-only helpers for the Prebuilt example.
 *
 * The adapter owns keyboard, pointer, and clipboard behavior. This module only
 * reads the stable cell address carried by the rendered cell elements so the
 * demo can implement its explicit commit-on-outside policy.
 */
import { isEmployeeColumnId, type EmployeeColumnId } from "./model";

export type ParsedCellAddress = {
  readonly rowId: number;
  readonly columnId: EmployeeColumnId;
};

/** Reads the stable `{ rowId, columnId }` address a cell element carries. */
export function parseCellAddress(dataset: {
  readonly rowId?: string | undefined;
  readonly columnId?: string | undefined;
}): ParsedCellAddress | null {
  const { rowId, columnId } = dataset;

  if (rowId === undefined || columnId === undefined) {
    return null;
  }

  const parsedRowId = Number(rowId);

  if (!Number.isInteger(parsedRowId) || parsedRowId <= 0) {
    return null;
  }

  if (!isEmployeeColumnId(columnId)) {
    return null;
  }

  return { rowId: parsedRowId, columnId };
}
