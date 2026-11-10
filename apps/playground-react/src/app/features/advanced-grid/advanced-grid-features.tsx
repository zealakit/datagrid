import type { ReactElement } from "react";
import {
  FEATURE_GROUPS,
  type BooleanFeatureKey,
  type FeatureFlags,
  type FrozenCount,
} from "./layout";

export type AdvancedGridFeaturesProps = {
  readonly features: FeatureFlags;
  readonly onToggle: (key: BooleanFeatureKey, enabled: boolean) => void;
  readonly onFrozenChange: (key: "frozenRows" | "frozenColumns", count: FrozenCount) => void;
};

const FROZEN_OPTIONS: ReadonlyArray<{ readonly value: FrozenCount; readonly label: string }> = [
  { value: 0, label: "None" },
  { value: 1, label: "First row" },
  { value: 2, label: "First two rows" },
];

const FROZEN_COLUMN_OPTIONS: ReadonlyArray<{
  readonly value: FrozenCount;
  readonly label: string;
}> = [
  { value: 0, label: "None" },
  { value: 1, label: "First column" },
  { value: 2, label: "First two columns" },
];

/**
 * Feature configuration panel. Every control maps to a flag that changes real
 * behaviour; the unit tests keep this list and `FeatureFlags` in sync.
 */
export function AdvancedGridFeatures({
  features,
  onToggle,
  onFrozenChange,
}: AdvancedGridFeaturesProps): ReactElement {
  return (
    <section className="adg-config" aria-labelledby="adg-config-heading">
      <header className="adg-config-head">
        <div>
          <h3 id="adg-config-heading">Feature configuration</h3>
          <p className="adg-hint">
            Each toggle disables a real capability. Disabled keys and pointer paths are swallowed,
            so the grid never performs a half-disabled action.
          </p>
        </div>
      </header>
      <div className="adg-config-grid">
        {FEATURE_GROUPS.map((group) => (
          <fieldset key={group.title} className="adg-config-group">
            <legend>{group.title}</legend>
            {group.toggles.map((toggle) => {
              const disabled =
                (toggle.key === "fixedRowHeaders" && !features.rowHeaders) ||
                (toggle.key === "fixedColumnHeaders" && !features.columnHeaders);

              return (
                <label
                  key={toggle.key}
                  className={disabled ? "adg-toggle is-disabled" : "adg-toggle"}
                >
                  <input
                    type="checkbox"
                    checked={features[toggle.key]}
                    disabled={disabled}
                    onChange={(event) => onToggle(toggle.key, event.target.checked)}
                    data-testid={`adg-toggle-${toggle.key}`}
                  />
                  <span className="adg-toggle-text">
                    <span className="adg-toggle-label">{toggle.label}</span>
                    <span className="adg-toggle-hint">
                      {disabled ? "Enable the header first" : toggle.hint}
                    </span>
                  </span>
                </label>
              );
            })}
          </fieldset>
        ))}
        <fieldset className="adg-config-group">
          <legend>Frozen panes</legend>
          <label className="adg-field">
            <span className="adg-field-label">Frozen rows</span>
            <select
              className="adg-control"
              aria-label="Frozen rows"
              value={String(features.frozenRows)}
              onChange={(event) =>
                onFrozenChange("frozenRows", Number(event.target.value) as FrozenCount)
              }
            >
              {FROZEN_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="adg-field">
            <span className="adg-field-label">Frozen columns</span>
            <select
              className="adg-control"
              aria-label="Frozen columns"
              value={String(features.frozenColumns)}
              onChange={(event) =>
                onFrozenChange("frozenColumns", Number(event.target.value) as FrozenCount)
              }
            >
              {FROZEN_COLUMN_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <p className="adg-hint">
            Applied as sticky positioning with offsets derived from the grid&apos;s own row heights
            and column widths, so resizing keeps the panes aligned.
          </p>
        </fieldset>
      </div>
    </section>
  );
}
