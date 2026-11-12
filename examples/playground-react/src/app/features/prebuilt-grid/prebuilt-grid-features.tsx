import type { ReactElement } from "react";
import { FEATURE_GROUPS, type BooleanFeatureKey, type FeatureFlags } from "./layout";

export type PrebuiltGridFeaturesProps = {
  readonly features: FeatureFlags;
  readonly onToggle: (key: BooleanFeatureKey, enabled: boolean) => void;
};

/**
 * Feature configuration panel. Every control maps to a Prebuilt DataGrid
 * configuration option that changes real behaviour.
 */
export function PrebuiltGridFeatures({
  features,
  onToggle,
}: PrebuiltGridFeaturesProps): ReactElement {
  return (
    <section className="adg-config" aria-labelledby="adg-config-heading">
      <header className="adg-config-head">
        <div>
          <h3 id="adg-config-heading">Feature configuration</h3>
          <p className="adg-hint">
            Capability toggles update the managed <code>DataGrid</code> configuration. Search,
            filtering, and sorting are application-owned and never change the grid instance.
          </p>
        </div>
      </header>
      <div className="adg-config-grid">
        {FEATURE_GROUPS.map((group) => (
          <fieldset key={group.title} className="adg-config-group">
            <legend>{group.title}</legend>
            {group.toggles.map((toggle) => (
              <label key={toggle.key} className="adg-toggle">
                <input
                  type="checkbox"
                  checked={features[toggle.key]}
                  onChange={(event) => onToggle(toggle.key, event.target.checked)}
                  data-testid={`adg-toggle-${toggle.key}`}
                />
                <span className="adg-toggle-text">
                  <span className="adg-toggle-label">{toggle.label}</span>
                  <span className="adg-toggle-hint">{toggle.hint}</span>
                </span>
              </label>
            ))}
          </fieldset>
        ))}
      </div>
    </section>
  );
}
