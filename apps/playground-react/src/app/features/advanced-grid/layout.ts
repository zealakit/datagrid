/**
 * Playground-only presentation state: the feature toggle model and the frozen
 * row/column offset math.
 *
 * The published package has no frozen-pane, disabled-feature, or capability
 * API. Freezing is therefore plain CSS sticky positioning computed here from
 * the app-supplied row heights and column widths.
 */
import type { AdvancedColumnId } from "./model";

export type FrozenCount = 0 | 1 | 2;

export type FeatureFlags = {
  readonly editing: boolean;
  readonly rangeSelection: boolean;
  readonly rowSelection: boolean;
  readonly columnSelection: boolean;
  readonly copy: boolean;
  readonly cut: boolean;
  readonly paste: boolean;
  readonly undo: boolean;
  readonly redo: boolean;
  readonly rowHeaders: boolean;
  readonly fixedRowHeaders: boolean;
  readonly columnHeaders: boolean;
  readonly fixedColumnHeaders: boolean;
  readonly cornerHeader: boolean;
  readonly columnResize: boolean;
  readonly rowResize: boolean;
  readonly search: boolean;
  readonly filters: boolean;
  readonly sorting: boolean;
  readonly frozenRows: FrozenCount;
  readonly frozenColumns: FrozenCount;
};

export type BooleanFeatureKey = Exclude<keyof FeatureFlags, "frozenRows" | "frozenColumns">;
export type FeatureKey = keyof FeatureFlags;

/** Every feature is on by default; the showcase starts fully featured. */
export const DEFAULT_FEATURES: FeatureFlags = {
  editing: true,
  rangeSelection: true,
  rowSelection: true,
  columnSelection: true,
  copy: true,
  cut: true,
  paste: true,
  undo: true,
  redo: true,
  rowHeaders: true,
  fixedRowHeaders: true,
  columnHeaders: true,
  fixedColumnHeaders: true,
  cornerHeader: true,
  columnResize: true,
  rowResize: true,
  search: true,
  filters: true,
  sorting: true,
  frozenRows: 0,
  frozenColumns: 0,
};

export type FeatureToggle = {
  readonly key: BooleanFeatureKey;
  readonly label: string;
  readonly hint: string;
};

export type FeatureGroup = {
  readonly title: string;
  readonly toggles: readonly FeatureToggle[];
};

/**
 * The single source of truth for the toggle panel. A unit test asserts that
 * this list covers every boolean feature flag, so no decorative toggle can be
 * added without a flag and no flag can be added without a control.
 */
export const FEATURE_GROUPS: readonly FeatureGroup[] = [
  {
    title: "Editing and interaction",
    toggles: [
      { key: "editing", label: "Cell editing", hint: "Editors, F2, Enter and type-to-edit" },
      { key: "rangeSelection", label: "Range selection", hint: "Shift+Arrow and pointer drag" },
      { key: "rowSelection", label: "Row selection", hint: "Clickable row headers" },
      { key: "columnSelection", label: "Column selection", hint: "Clickable column headers" },
    ],
  },
  {
    title: "Clipboard and history",
    toggles: [
      { key: "copy", label: "Copy", hint: "Ctrl/Cmd+C on the grid" },
      { key: "cut", label: "Cut", hint: "Ctrl/Cmd+X clears after copying" },
      { key: "paste", label: "Paste", hint: "Ctrl/Cmd+V writes a batch" },
      { key: "undo", label: "Undo", hint: "Ctrl/Cmd+Z" },
      { key: "redo", label: "Redo", hint: "Ctrl/Cmd+Shift+Z or Ctrl+Y" },
    ],
  },
  {
    title: "Headers",
    toggles: [
      { key: "rowHeaders", label: "Row headers", hint: "Number gutter on the left" },
      {
        key: "fixedRowHeaders",
        label: "Fixed row header",
        hint: "Keep the gutter pinned while scrolling sideways",
      },
      { key: "columnHeaders", label: "Column headers", hint: "Header row above the data" },
      {
        key: "fixedColumnHeaders",
        label: "Fixed header row",
        hint: "Keep the header pinned while scrolling down",
      },
      {
        key: "cornerHeader",
        label: "Corner / select all",
        hint: "Select-all corner cell",
      },
    ],
  },
  {
    title: "Sizing",
    toggles: [
      { key: "columnResize", label: "Column resizing", hint: "Drag or use arrow keys" },
      { key: "rowResize", label: "Row resizing", hint: "Drag the row-header edge" },
    ],
  },
  {
    title: "Data view",
    toggles: [
      { key: "search", label: "Global search", hint: "Search across text columns" },
      { key: "filters", label: "Column filters", hint: "Build per-column filters" },
      { key: "sorting", label: "Sorting", hint: "Sort by any column" },
    ],
  },
];

export const ALL_FEATURE_TOGGLES: readonly FeatureToggle[] = FEATURE_GROUPS.flatMap(
  (group) => group.toggles,
);

export function isBooleanFeature(key: FeatureKey): key is BooleanFeatureKey {
  return key !== "frozenRows" && key !== "frozenColumns";
}

/**
 * Sticky `top` for each frozen row: the header height plus the heights of the
 * preceding frozen rows. Rows outside the frozen prefix are absent from the
 * map, which is what the renderer uses to decide whether a row is frozen.
 */
export function frozenRowOffsets(
  rowIds: readonly number[],
  heights: ReadonlyMap<number, number>,
  headerHeight: number,
  count: FrozenCount,
): ReadonlyMap<number, number> {
  const offsets = new Map<number, number>();
  let top = headerHeight;

  for (const rowId of rowIds.slice(0, count)) {
    offsets.set(rowId, top);

    const height = heights.get(rowId);

    if (height === undefined) {
      break;
    }

    top += height;
  }

  return offsets;
}

/** Sticky `top` for one frozen row, or null when it is not frozen. */
export function frozenRowTop(
  rowIds: readonly number[],
  heights: ReadonlyMap<number, number>,
  headerHeight: number,
  rowId: number,
): number | null {
  return frozenRowOffsets(rowIds, heights, headerHeight, 2).get(rowId) ?? null;
}

/**
 * Sticky `left` for each frozen column: the row-header gutter plus the widths
 * of the preceding frozen columns.
 */
export function frozenColumnOffsets(
  columnIds: readonly AdvancedColumnId[],
  widths: ReadonlyMap<AdvancedColumnId, number>,
  gutterWidth: number,
  count: FrozenCount,
): ReadonlyMap<AdvancedColumnId, number> {
  const offsets = new Map<AdvancedColumnId, number>();
  let left = gutterWidth;

  for (const columnId of columnIds.slice(0, count)) {
    offsets.set(columnId, left);

    const width = widths.get(columnId);

    if (width === undefined) {
      break;
    }

    left += width;
  }

  return offsets;
}

/** Sticky `left` for one frozen column, or null when it is not frozen. */
export function frozenColumnLeft(
  columnIds: readonly AdvancedColumnId[],
  widths: ReadonlyMap<AdvancedColumnId, number>,
  gutterWidth: number,
  columnId: AdvancedColumnId,
): number | null {
  return frozenColumnOffsets(columnIds, widths, gutterWidth, 2).get(columnId) ?? null;
}

/** Immutable toggle helper so the panel never mutates the flags object. */
export function withFeature(
  features: FeatureFlags,
  key: BooleanFeatureKey,
  enabled: boolean,
): FeatureFlags {
  return { ...features, [key]: enabled };
}

export function withFrozenCount(
  features: FeatureFlags,
  key: "frozenRows" | "frozenColumns",
  count: FrozenCount,
): FeatureFlags {
  return { ...features, [key]: count };
}
