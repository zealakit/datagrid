import { dataGridMessagesEn } from "./messages/en.js";
import type { DataGridMessages } from "./messages/types.js";
import type { ReactNode } from "react";
import type { DataGridPaginationResult } from "../../row-model/hooks.js";
import type { DataGridFeatures, DataGridSelectionMode } from "./types.js";
import type { DataGridFillHandleFeatures } from "./props-types.js";
import type {
  DataGridColumnGroup,
  DataGridColumnViewState,
  DataGridRowSelectionState,
} from "../../types/index.js";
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
  readonly tree?: ResolvedTreeFeatures;
  readonly grouping?: ResolvedGroupingFeatures;
  readonly columns?: ResolvedColumnLayoutFeatures;
  readonly rows?: ResolvedRowFeatures;
  readonly fillHandle?: ResolvedFillHandle;
  readonly pagination?: ResolvedPaginationFeatures;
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
  readonly messages?: DataGridMessages;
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
export type ResolvedFillHandle = {
  readonly mode: "copy" | "series";
  readonly onResult?: NonNullable<DataGridFillHandleFeatures["onResult"]>;
};

/** Fill handle configuration; also read in external-instance mode (presentation only). */
export function resolveFillHandle(
  features: DataGridFeatures | undefined,
): ResolvedFillHandle | undefined {
  const request = features?.fillHandle;

  if (!request) {
    return undefined;
  }

  const options = request === true ? {} : request;

  return {
    mode: options.mode ?? "series",
    ...(options.onResult ? { onResult: options.onResult } : {}),
  };
}

export type ResolvedVirtualization = {
  /** `false` turns the built-in virtualizer off even for large grids. */
  readonly enabled: boolean;
  readonly overscan?: number;
  /** CSS height of the scroll viewport. Defaults to 480. */
  readonly height: number | string;
};

export type ResolvedExport = {
  readonly filename: string;
  readonly delimiter: "," | ";" | "\t" | "|";
  readonly scope: "all" | "visible" | "selection";
};

/** Export menu configuration (presentation only, so it is not part of the instance signature). */
export function resolveExport(features: DataGridFeatures | undefined): ResolvedExport | undefined {
  const request = features?.export;

  if (!request) {
    return undefined;
  }

  const options = request === true ? {} : request;

  return {
    filename: options.filename ?? "export.csv",
    delimiter: options.delimiter ?? ",",
    scope: options.scope ?? "visible",
  };
}

/** Row count above which Prebuilt virtualizes rows automatically (unless disabled). */
export const AUTO_VIRTUALIZATION_ROW_THRESHOLD = 1000;

/** Virtualization is presentation only (it never changes the instance), so it is not in the signature. */
export function resolveVirtualization(
  features: DataGridFeatures | undefined,
): ResolvedVirtualization | undefined {
  const request = features?.virtualization;

  if (request === undefined) {
    return undefined;
  }

  if (request === false) {
    return { enabled: false, height: 480 };
  }

  const options = request === true ? {} : request;

  return {
    enabled: true,
    height: options.height ?? 480,
    ...(options.overscan !== undefined ? { overscan: options.overscan } : {}),
  };
}

export type ResolvedRowFeatures = {
  readonly selection?: {
    readonly mode: "single" | "multiple";
    readonly isRowSelectable?: (row: never) => boolean;
    readonly rowLabel: string | ((rowId: unknown) => string);
    readonly selectAllLabel: string;
    readonly onChange?: (selection: DataGridRowSelectionState<unknown>) => void;
  };
  readonly detail?: NonNullable<DataGridFeatures["rowDetail"]>;
  readonly pinned?: NonNullable<DataGridFeatures["pinnedRows"]>;
  readonly operations?: NonNullable<DataGridFeatures["rowOperations"]>;
};

/** Row feature configuration; also read in external-instance mode (presentation only). */
export function resolveRowFeatures(
  features: DataGridFeatures | undefined,
  messages: DataGridMessages = dataGridMessagesEn,
): ResolvedRowFeatures | undefined {
  const request = features?.rowSelection;
  const options = typeof request === "object" ? request : {};
  const mode = typeof request === "string" ? request : (options.mode ?? "multiple");
  const selection = request
    ? {
        mode,
        ...(options.isRowSelectable ? { isRowSelectable: options.isRowSelectable } : {}),
        rowLabel: options.rowLabel ?? messages.selectRow,
        selectAllLabel: options.selectAllLabel ?? messages.selectAllRows,
        ...(options.onChange ? { onChange: options.onChange } : {}),
      }
    : undefined;

  if (!selection && !features?.rowDetail && !features?.pinnedRows && !features?.rowOperations) {
    return undefined;
  }

  return {
    ...(selection ? { selection } : {}),
    ...(features?.rowDetail ? { detail: features.rowDetail } : {}),
    ...(features?.pinnedRows ? { pinned: features.pinnedRows } : {}),
    ...(features?.rowOperations ? { operations: features.rowOperations } : {}),
  };
}

export type ResolvedColumnLayoutFeatures = {
  readonly initial?: Partial<DataGridColumnViewState<string>>;
  readonly groups?: readonly DataGridColumnGroup<string>[];
  readonly reorder: boolean;
  readonly pinnedStyles: boolean;
  readonly groupHeader?: (groupId: string) => ReactNode;
};

/** Column layout configuration; also read in external-instance mode (presentation only). */
export function resolveColumnLayoutFeatures(
  features: DataGridFeatures | undefined,
): ResolvedColumnLayoutFeatures | undefined {
  const request = features?.columns;

  if (!request) {
    return undefined;
  }

  const options = request === true ? {} : request;

  return {
    ...(options.initial ? { initial: options.initial } : {}),
    ...(options.groups ? { groups: options.groups } : {}),
    reorder: options.reorder !== false,
    pinnedStyles: options.pinnedStyles !== false,
    ...(options.groupHeader ? { groupHeader: options.groupHeader } : {}),
  };
}

export type ResolvedGroupingFeatures = {
  readonly columns: readonly string[];
  readonly defaultExpanded: boolean | "all";
  readonly footer?: boolean | { readonly label?: unknown };
  readonly toggleLabel: (expanded: boolean) => string;
  readonly groupLabel?: NonNullable<DataGridFeatures["grouping"]>["groupLabel"];
};

/** Grouping configuration; also read in external-instance mode (presentation only). */
export function resolveGroupingFeatures(
  features: DataGridFeatures | undefined,
  messages: DataGridMessages = dataGridMessagesEn,
): ResolvedGroupingFeatures | undefined {
  const request = features?.grouping;

  if (!request) {
    return undefined;
  }

  return {
    columns: request.columns,
    defaultExpanded: request.defaultExpanded ?? false,
    ...(request.footer !== undefined ? { footer: request.footer } : {}),
    toggleLabel:
      request.toggleLabel ??
      ((expanded) => (expanded ? messages.collapseGroup : messages.expandGroup)),
    ...(request.groupLabel ? { groupLabel: request.groupLabel } : {}),
  };
}

export type ResolvedTreeFeatures = {
  readonly getParentId: (row: never) => unknown;
  readonly defaultExpanded?: "all" | readonly unknown[];
  readonly filterMode?: "keep-ancestors" | "leaf-only";
  readonly toggleLabel: (expanded: boolean) => string;
};

export type ResolvedPaginationFeatures = {
  readonly pageSize?: number;
  readonly pageIndex?: number;
  readonly manual: boolean;
  readonly rowCount?: number;
  readonly pager: boolean;
  readonly renderPager?: (page: DataGridPaginationResult) => ReactNode;
  readonly previousLabel: string;
  readonly nextLabel: string;
  readonly statusLabel: (pageNumber: number, pageCount: number) => string;
};

function resolveTreeFeatures(
  features: DataGridFeatures | undefined,
  messages: DataGridMessages = dataGridMessagesEn,
): ResolvedTreeFeatures | undefined {
  const request = features?.tree;

  if (!request) {
    return undefined;
  }

  return {
    getParentId: request.getParentId,
    ...(request.defaultExpanded !== undefined ? { defaultExpanded: request.defaultExpanded } : {}),
    ...(request.filterMode ? { filterMode: request.filterMode } : {}),
    toggleLabel:
      request.toggleLabel ?? ((expanded) => (expanded ? messages.collapseRow : messages.expandRow)),
  };
}

export function resolvePaginationFeatures(
  features: DataGridFeatures | undefined,
  messages: DataGridMessages = dataGridMessagesEn,
): ResolvedPaginationFeatures | undefined {
  const request = features?.pagination;

  if (request === undefined || request === false) {
    return undefined;
  }

  const options = request === true ? {} : request;

  return {
    ...(options.pageSize !== undefined ? { pageSize: options.pageSize } : {}),
    ...(options.pageIndex !== undefined ? { pageIndex: options.pageIndex } : {}),
    manual: options.manual === true,
    ...(options.rowCount !== undefined ? { rowCount: options.rowCount } : {}),
    pager: options.pager !== false,
    ...(options.renderPager ? { renderPager: options.renderPager } : {}),
    previousLabel: options.previousLabel ?? messages.previousPage,
    nextLabel: options.nextLabel ?? messages.nextPage,
    statusLabel: options.statusLabel ?? messages.pageStatus,
  };
}

export type ResolvedFilteringFeatures = {
  readonly quickFilter: boolean;
  readonly columnFilters: boolean;
  readonly quickFilterLabel: string;
  readonly columnFilterLabel: (columnLabel: string) => string;
};

/** Filtering UI configuration; also read in external-instance mode (presentation only). */
export function resolveFilteringFeatures(
  features: DataGridFeatures | undefined,
  messages: DataGridMessages = dataGridMessagesEn,
): ResolvedFilteringFeatures | undefined {
  const request = features?.filtering;

  if (request === undefined || request === false) {
    return undefined;
  }

  return {
    quickFilter: request === true || request.quickFilter !== false,
    columnFilters: request === true || request.columnFilters !== false,
    quickFilterLabel:
      (typeof request === "object" && request.quickFilterLabel) || messages.filterRows,
    columnFilterLabel:
      (typeof request === "object" && request.columnFilterLabel) || messages.filterColumn,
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
  const messages = context.messages ?? dataGridMessagesEn;
  const filtering = resolveFilteringFeatures(features, messages);
  const tree = resolveTreeFeatures(features, messages);
  const grouping = resolveGroupingFeatures(features, messages);
  const columnLayout = resolveColumnLayoutFeatures(features);
  const rowFeatures = resolveRowFeatures(features, messages);
  const fillHandle = resolveFillHandle(features);
  const pagination = resolvePaginationFeatures(features, messages);
  const signature = [
    historySignature,
    `batch:${context.hasBatchWriter ? "on" : "off"}`,
    `guard:${requested.formulaGuard}`,
    `sorting:${sorting ? `${sorting.multi}:${sorting.locale ?? ""}:${JSON.stringify(sorting.initial ?? null)}` : "off"}`,
    `filtering:${filtering ? "on" : "off"}`,
    `grouping:${grouping ? `${grouping.columns.join(",")}:${String(grouping.defaultExpanded)}:${JSON.stringify(grouping.footer ?? null)}` : "off"}`,
    `columns:${columnLayout ? JSON.stringify([columnLayout.groups ?? null, columnLayout.initial?.order ?? null]) : "off"}`,
    `rows:${rowFeatures ? `${rowFeatures.selection?.mode ?? ""}:${rowFeatures.detail ? "detail" : ""}:${JSON.stringify(rowFeatures.pinned ?? null)}:${rowFeatures.operations ? "ops" : ""}` : "off"}`,
    `fill:${fillHandle ? fillHandle.mode : "off"}`,
    `tree:${tree ? `${tree.filterMode ?? ""}:${String(tree.defaultExpanded)}` : "off"}`,
    `pagination:${pagination ? `${pagination.pageSize ?? ""}:${pagination.manual}` : "off"}`,
  ].join("|");

  return {
    selection,
    editing,
    clipboard,
    formulaGuard: requested.formulaGuard,
    ...(sorting ? { sorting } : {}),
    ...(filtering ? { filtering } : {}),
    ...(tree ? { tree } : {}),
    ...(grouping ? { grouping } : {}),
    ...(columnLayout ? { columns: columnLayout } : {}),
    ...(rowFeatures ? { rows: rowFeatures } : {}),
    ...(fillHandle ? { fillHandle } : {}),
    ...(pagination ? { pagination } : {}),
    ...(history ? { history } : {}),
    columnResizing,
    rowResizing,
    rowHeaders,
    signature,
  };
}
