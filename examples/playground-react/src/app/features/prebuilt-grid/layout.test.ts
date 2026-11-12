import { describe, expect, it } from "vitest";
import { ALL_FEATURE_TOGGLES, DEFAULT_FEATURES, FEATURE_GROUPS, withFeature } from "./layout";

describe("feature flags", () => {
  const toggleKeys = ALL_FEATURE_TOGGLES.map((toggle) => toggle.key);

  it("exposes a control for every feature flag exactly once", () => {
    expect([...toggleKeys].sort()).toEqual([...Object.keys(DEFAULT_FEATURES)].sort());
    expect(new Set(toggleKeys).size).toBe(toggleKeys.length);
  });

  it("groups every control under a titled section", () => {
    expect(FEATURE_GROUPS.length).toBeGreaterThan(0);

    for (const group of FEATURE_GROUPS) {
      expect(group.title.length).toBeGreaterThan(0);
      expect(group.toggles.length).toBeGreaterThan(0);
    }
  });

  it("starts fully featured", () => {
    for (const toggle of ALL_FEATURE_TOGGLES) {
      expect(DEFAULT_FEATURES[toggle.key]).toBe(true);
    }
  });

  it("updates flags immutably", () => {
    const next = withFeature(DEFAULT_FEATURES, "editing", false);

    expect(next.editing).toBe(false);
    expect(DEFAULT_FEATURES.editing).toBe(true);
    expect(next.copy).toBe(true);
  });
});
