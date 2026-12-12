import type {
  DataGridEmbeddedOptions,
  ResolvedDataGridEmbeddedOptions,
} from "../types/embedded.js";

export function resolveEmbeddedOptions(
  embedded?: boolean | DataGridEmbeddedOptions,
): ResolvedDataGridEmbeddedOptions | null {
  if (!embedded) {
    return null;
  }
  if (embedded === true) {
    return {
      enabled: true,
      preventScrollOnFocus: true,
      allowPassiveFocusFallback: false,
      stopKeyPropagation: true,
      tabBehavior: "exit",
      commitOnBlurOutside: true,
      clearSelectionOnBlurOutside: true,
      autoVirtualize: false,
    };
  }
  if (embedded.enabled === false) {
    return null;
  }
  return {
    enabled: true,
    preventScrollOnFocus: embedded.preventScrollOnFocus ?? true,
    allowPassiveFocusFallback: embedded.allowPassiveFocusFallback ?? false,
    stopKeyPropagation: embedded.stopKeyPropagation ?? true,
    tabBehavior: embedded.tabBehavior ?? "exit",
    commitOnBlurOutside: embedded.commitOnBlurOutside ?? true,
    clearSelectionOnBlurOutside: embedded.clearSelectionOnBlurOutside ?? true,
    autoVirtualize: embedded.autoVirtualize ?? false,
    ...(embedded.maxHeight !== undefined ? { maxHeight: embedded.maxHeight } : {}),
    ...(embedded.ignoreKey ? { ignoreKey: embedded.ignoreKey } : {}),
    ...(embedded.onBoundaryExit ? { onBoundaryExit: embedded.onBoundaryExit } : {}),
  };
}

export function createEmbeddedDataGridPreset(
  overrides: Omit<DataGridEmbeddedOptions, "enabled"> = {},
): ResolvedDataGridEmbeddedOptions {
  const resolved = resolveEmbeddedOptions({ ...overrides, enabled: true });
  return resolved as ResolvedDataGridEmbeddedOptions;
}

export function getEmbeddedContainerStyle(
  embedded?: boolean | DataGridEmbeddedOptions,
): Record<string, string> {
  const resolved = resolveEmbeddedOptions(embedded);
  if (!resolved) {
    return {};
  }
  const style: Record<string, string> = {
    maxWidth: "100%",
    overflowX: "auto",
    overscrollBehaviorX: "contain",
  };
  if (resolved.maxHeight !== undefined) {
    style["maxHeight"] =
      typeof resolved.maxHeight === "number" ? `${resolved.maxHeight}px` : resolved.maxHeight;
    style["overflowY"] = "auto";
  }
  return style;
}
