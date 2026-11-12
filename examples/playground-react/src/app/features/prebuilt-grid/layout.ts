/**
 * Playground-only presentation state for the Prebuilt DataGrid example.
 *
 * Every toggle maps to a configuration option that the Prebuilt `DataGrid`
 * actually supports. Search, filtering, and sorting stay application-owned:
 * the package intentionally ships no row model.
 */

export type FeatureFlags = {
  readonly editing: boolean;
  readonly rangeSelection: boolean;
  readonly copy: boolean;
  readonly cut: boolean;
  readonly paste: boolean;
  readonly history: boolean;
  readonly rowHeaders: boolean;
  readonly columnResize: boolean;
  readonly rowResize: boolean;
  readonly search: boolean;
  readonly filters: boolean;
  readonly sorting: boolean;
};

export type BooleanFeatureKey = keyof FeatureFlags;

/** Every supported feature is on by default; the showcase starts fully featured. */
export const DEFAULT_FEATURES: FeatureFlags = {
  editing: true,
  rangeSelection: true,
  copy: true,
  cut: true,
  paste: true,
  history: true,
  rowHeaders: true,
  columnResize: true,
  rowResize: true,
  search: true,
  filters: true,
  sorting: true,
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
 * this list covers every feature flag, so no decorative toggle can be added
 * without a flag and no flag can be added without a control.
 */
export const FEATURE_GROUPS: readonly FeatureGroup[] = [
  {
    title: "Editing and selection",
    toggles: [
      { key: "editing", label: "Cell editing", hint: "Editors, F2, Enter and type-to-edit" },
      { key: "rangeSelection", label: "Range selection", hint: "Shift+Arrow and pointer drag" },
    ],
  },
  {
    title: "Clipboard and history",
    toggles: [
      { key: "copy", label: "Copy", hint: "Ctrl/Cmd+C on the grid" },
      { key: "cut", label: "Cut", hint: "Ctrl/Cmd+X clears after copying" },
      { key: "paste", label: "Paste", hint: "Ctrl/Cmd+V writes a batch" },
      { key: "history", label: "Undo / redo", hint: "Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z" },
    ],
  },
  {
    title: "Layout",
    toggles: [
      { key: "rowHeaders", label: "Row headers", hint: "Number gutter on the left" },
      { key: "columnResize", label: "Column resizing", hint: "Drag or use arrow keys" },
      { key: "rowResize", label: "Row resizing", hint: "Drag the row-header edge" },
    ],
  },
  {
    title: "Application data view",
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

/** Immutable toggle helper so the panel never mutates the flags object. */
export function withFeature(
  features: FeatureFlags,
  key: BooleanFeatureKey,
  enabled: boolean,
): FeatureFlags {
  return { ...features, [key]: enabled };
}
