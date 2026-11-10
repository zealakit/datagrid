import { useMemo, useRef } from "react";
import {
  createAdvancedGrid,
  INITIAL_COLUMN_WIDTHS,
  type AdvancedGrid,
} from "./create-advanced-grid";
import type { AdvancedColumnId, AdvancedColumnValidator, Employee } from "./model";
import { computeViewRows, type GridView } from "./view-model";

type GridSlot = {
  readonly signature: string;
  readonly grid: AdvancedGrid;
};

export type AdvancedGridView = {
  readonly grid: AdvancedGrid;
  readonly visibleRows: readonly Employee[];
};

/**
 * Keeps one live grid instance for the current visible row order.
 *
 * The shared package has no row-model update API, so a different filtered or
 * sorted order requires a new instance over the *same* row objects. The
 * signature only changes when the visible row ids (or an explicit refresh)
 * change, so toggling features never rebuilds the grid.
 */
export function useAdvancedGrid(
  rows: readonly Employee[],
  view: GridView,
  revision: number,
  validateValue: AdvancedColumnValidator,
): AdvancedGridView {
  const visibleRows = useMemo(() => computeViewRows(rows, view), [rows, view]);
  const signature = `${revision}:${visibleRows.map((row) => row.id).join(",")}`;
  const slotRef = useRef<GridSlot | null>(null);
  // Sizing lives on the grid instance, so carry the user's column widths into
  // the instance created for the next filtered/sorted view.
  const widthsRef = useRef<ReadonlyMap<AdvancedColumnId, number>>(INITIAL_COLUMN_WIDTHS);
  const slot = slotRef.current;

  if (!slot || slot.signature !== signature) {
    slotRef.current = {
      signature,
      grid: createAdvancedGrid(
        visibleRows,
        slot?.grid,
        widthsRef.current,
        validateValue,
        (widths) => {
          widthsRef.current = widths;
        },
      ),
    };
  }

  const current = slotRef.current as GridSlot;

  return { grid: current.grid, visibleRows };
}
