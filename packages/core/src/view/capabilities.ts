import type { GridCapabilities, ResolvedGridCapabilities } from "./types.js";

/** Resolves optional capabilities; omitted fields default to enabled. */
export function resolveCapabilities(input: GridCapabilities | undefined): ResolvedGridCapabilities {
  return Object.freeze({
    editable: input?.editable ?? true,
    selectable: input?.selectable ?? true,
    rangeSelectable: input?.rangeSelectable ?? true,
    clipboard: Object.freeze({
      copy: input?.clipboard?.copy ?? true,
      cut: input?.clipboard?.cut ?? true,
      paste: input?.clipboard?.paste ?? true,
    }),
  });
}
