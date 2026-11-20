import type { RangeGeometrySource } from "../view/index.js";
import { columnIndexToLabel, normalizeHeaderConfig } from "./header-config.js";
import type { GridHeaderOptions } from "./types.js";

/** Row/column header configuration and display labels (labels are derived, never identity). */
export function createHeaders<TRowId, TColumnId>(
  k: RangeGeometrySource<TRowId, TColumnId>,
  headerOptions: GridHeaderOptions | undefined,
) {
  const headerConfig = normalizeHeaderConfig(headerOptions);

  return {
    getHeaderConfig() {
      return headerConfig;
    },
    getRowHeaderLabel(rowId: TRowId): string | null {
      const index = k.rowOrderIndex.get(rowId);
      return index === undefined ? null : String(index + 1);
    },
    getColumnHeaderLabel(columnId: TColumnId): string | null {
      const index = k.columnOrderIndex.get(columnId);
      return index === undefined ? null : columnIndexToLabel(index + 1);
    },
  };
}
