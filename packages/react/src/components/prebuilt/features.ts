import type { DataGridFeatures, DataGridSelectionMode } from "./types.js";
import type {
  DataGridFormulaGuard,
  DataGridHistoryOptions,
  DataGridSortingModel,
} from "../../types/index.js";

export type ResolvedSimplePresentationFeatures = {
  readonly columnResizing: boolean;
  readonly rowResizing: boolean;
  readonly rowHeaders: boolean;
};

export type ResolvedSimpleFeatures = ResolvedSimplePresentationFeatures & {
  readonly selection: DataGridSelectionMode;
  readonly editing: boolean;
  readonly clipboard: {
    readonly copy: boolean;
    readonly cut: boolean;
    readonly paste: boolean;
  };
  readonly formulaGuard: DataGridFormulaGuard;
  readonly sorting?: {
    readonly multi: boolean;
    readonly initial?: DataGridSortingModel<string>;
    readonly locale?: string;
  };
  readonly filtering?: ResolvedFilteringFeatures;
  readonly history?: DataGridHistoryOptions;
  readonly columnResizing: boolean;
  readonly rowResizing: boolean;
  readonly rowHeaders: boolean;
  /** Capability-affecting signature. Presentation-only features are excluded. */
  readonly signature: string;
};

type FeatureContext = {
  readonly hasEditableColumns: boolean;
  readonly hasSingleWriter: boolean;
  readonly hasBatchWriter: boolean;
};

/**
 * Resolves presentation-only feature flags. These never affect capabilities and
 * therefore never require instance recreation.
 */
export function resolveSimplePresentationFeatures(
  features: Pick<DataGridFeatures, "columnResizing" | "rowResizing" | "rowHeaders"> | undefined,
): ResolvedSimplePresentationFeatures {
  const rowResizing = features?.rowResizing === true;
  const rowHeaders = features?.rowHeaders === true || rowResizing;

  return {
    columnResizing: features?.columnResizing === true,
    rowResizing,
    rowHeaders,
  };
}

/** Prebuilt guards copied text against spreadsheet formula injection unless told otherwise. */
const DEFAULT_FORMULA_GUARD: DataGridFormulaGuard = "prefix-quote";

function requestedClipboard(features: DataGridFeatures | undefined): {
  readonly copy: boolean;
  readonly cut: boolean;
  readonly paste: boolean;
  readonly formulaGuard: DataGridFormulaGuard;
} {
  const requested = features?.clipboard;

  if (requested === true) {
    return { copy: true, cut: true, paste: true, formulaGuard: DEFAULT_FORMULA_GUARD };
  }

  if (requested && typeof requested === "object") {
    return {
      copy: requested.copy === true,
      cut: requested.cut === true,
      paste: requested.paste === true,
      formulaGuard: requested.formulaGuard ?? DEFAULT_FORMULA_GUARD,
    };
  }

  return { copy: false, cut: false, paste: false, formulaGuard: DEFAULT_FORMULA_GUARD };
}

function requestedHistory(features: DataGridFeatures | undefined): {
  readonly enabled: boolean;
  readonly limit?: number;
} {
  const requested = features?.history;

  if (requested === true) {
    return { enabled: true };
  }

  if (requested && typeof requested === "object") {
    return {
      enabled: true,
      ...(requested.limit !== undefined ? { limit: requested.limit } : {}),
    };
  }

  return { enabled: false };
}

/**
 * Maps the declarative Simple feature config onto the existing capability and
 * history options. This is default configuration only; Core remains the
 * enforcement point.
 */
export type ResolvedFilteringFeatures = {
  readonly quickFilter: boolean;
  readonly columnFilters: boolean;
  readonly quickFilterLabel: string;
  readonly columnFilterLabel: (columnLabel: string) => string;
};

/** Filtering UI configuration; also read in external-instance mode (presentation only). */
export function resolveFilteringFeatures(
  features: DataGridFeatures | undefined,
): ResolvedFilteringFeatures | undefined {
  const request = features?.filtering;

  if (request === undefined || request === false) {
    return undefined;
  }

  return {
    quickFilter: request === true || request.quickFilter !== false,
    columnFilters: request === true || request.columnFilters !== false,
    quickFilterLabel: (typeof request === "object" && request.quickFilterLabel) || "Filter rows",
    columnFilterLabel:
      (typeof request === "object" && request.columnFilterLabel) ||
      ((columnLabel: string) => `Filter ${columnLabel}`),
  };
}

export function resolveSimpleFeatures(
  features: DataGridFeatures | undefined,
  context: FeatureContext,
): ResolvedSimpleFeatures {
  const selection = features?.selection ?? "cell";
  const editingRequested = features?.editing ?? true;
  const editing =
    editingRequested &&
    context.hasEditableColumns &&
    (context.hasSingleWriter || context.hasBatchWriter);
  const requested = requestedClipboard(features);
  const selectionEnabled = selection !== false;
  const clipboard = {
    copy: requested.copy && selectionEnabled,
    cut: requested.cut && selectionEnabled && editing && context.hasBatchWriter,
    paste: requested.paste && selectionEnabled && editing && context.hasBatchWriter,
  };
  const historyRequest = requestedHistory(features);
  const historyLimitDisabled = historyRequest.limit !== undefined && historyRequest.limit <= 0;
  const historyEnabled = historyRequest.enabled && context.hasBatchWriter && !historyLimitDisabled;
  const history = historyEnabled
    ? {
        enabled: true as const,
        recordCommittedValues: true as const,
        ...(historyRequest.limit !== undefined ? { limit: historyRequest.limit } : {}),
      }
    : undefined;
  const { columnResizing, rowResizing, rowHeaders } = resolveSimplePresentationFeatures(features);
  const historySignature = history ? `history:${history.limit ?? "default"}` : "history:off";
  // Selection, editing and clipboard are runtime capabilities (`grid.setCapabilities`) and never
  // recreate the instance. Only creation-time options do: history and the batch-writer callbacks.
  const sortingRequest = features?.sorting;
  const sorting =
    sortingRequest === undefined || sortingRequest === false
      ? undefined
      : {
          multi: sortingRequest === true || sortingRequest.multi !== false,
          ...(typeof sortingRequest === "object" && sortingRequest.initial
            ? { initial: sortingRequest.initial }
            : {}),
          ...(typeof sortingRequest === "object" && sortingRequest.locale
            ? { locale: sortingRequest.locale }
            : {}),
        };
  const filtering = resolveFilteringFeatures(features);
  const signature = [
    historySignature,
    `batch:${context.hasBatchWriter ? "on" : "off"}`,
    `guard:${requested.formulaGuard}`,
    `sorting:${sorting ? `${sorting.multi}:${sorting.locale ?? ""}:${JSON.stringify(sorting.initial ?? null)}` : "off"}`,
    `filtering:${filtering ? "on" : "off"}`,
  ].join("|");

  return {
    selection,
    editing,
    clipboard,
    formulaGuard: requested.formulaGuard,
    ...(sorting ? { sorting } : {}),
    ...(filtering ? { filtering } : {}),
    ...(history ? { history } : {}),
    columnResizing,
    rowResizing,
    rowHeaders,
    signature,
  };
}
