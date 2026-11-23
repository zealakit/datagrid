import type { ReactElement } from "react";
import { getDataGridFillHandleProps } from "../../../fill/fill-hooks.js";
import type { DataGrid as DataGridInstance } from "../../../types/index.js";
import type { ResolvedFillHandle } from "../features.js";

// oxlint-disable-next-line typescript/no-explicit-any -- the handle only uses identity-agnostic grid methods
type AnyGrid = DataGridInstance<any, any, any>;

/** The cell that carries the handle: the range's bottom-right corner, or the lone active cell. */
export function isFillCorner(
  cellProps: Record<string, unknown>,
  active: boolean,
  selected: boolean,
): boolean {
  const edges = cellProps["data-range-edge"];

  if (typeof edges === "string") {
    return edges.includes("bottom") && edges.includes("right");
  }

  return active && selected;
}

export function PrebuiltFillHandle({
  grid,
  fill,
}: {
  readonly grid: AnyGrid;
  readonly fill: ResolvedFillHandle;
}): ReactElement {
  const props = getDataGridFillHandleProps(grid, {
    mode: fill.mode,
    ...(fill.onResult ? { onResult: fill.onResult as never } : {}),
  });

  return (
    <span
      {...props}
      className="data-grid-simple__fill-handle"
      aria-hidden="true"
      style={{
        position: "absolute",
        insetBlockEnd: -3,
        insetInlineEnd: -3,
        width: 7,
        height: 7,
        cursor: "crosshair",
        background: "currentColor",
        touchAction: "none",
      }}
    />
  );
}
