import type { CellAddress, CellValue, ListenerGuard } from "../foundation/index.js";
import type {
  CellEditabilityResolver,
  CellRange,
  GridColumn,
  GridNavigationOrder,
  ResolvedCellRange,
  ResolvedGridCapabilities,
} from "../view/index.js";

/**
 * Identifies one editing session within a grid instance.
 */
export type EditingSessionId = string & {
  readonly __brand: "EditingSessionId";
};

export type EditingStatus = "editing" | "validating" | "committing";

export type EditError = {
  readonly phase: "validation" | "commit";
  readonly cause: unknown;
};

/**
 * Immutable snapshot of the single active editing session.
 */
export type EditingSession<TRowId, TColumnId> = {
  readonly id: EditingSessionId;
  readonly cell: CellAddress<TRowId, TColumnId>;
  readonly initialValue: CellValue;
  readonly draftValue: CellValue;
  readonly revision: number;
  readonly status: EditingStatus;
  readonly error: EditError | null;
};

/**
 * The selection state exposed to adapters. `selectedCell` remains the
 * single-cell selection/focus cell; `range` describes a multi-cell selection
 * when present.
 */
export type GridSelectionState<TRowId, TColumnId> = {
  readonly activeCell: CellAddress<TRowId, TColumnId> | null;
  readonly selectedCell: CellAddress<TRowId, TColumnId> | null;
  readonly range: CellRange<TRowId, TColumnId> | null;
};

/**
 * Immutable snapshot for one grid instance.
 */
export type GridState<TRow, TRowId, TColumnId> = {
  readonly rows: readonly TRow[];
  readonly columns: readonly GridColumn<TRow, TColumnId>[];
  readonly activeCell: CellAddress<TRowId, TColumnId> | null;
  readonly selectedCell: CellAddress<TRowId, TColumnId> | null;
  readonly range: CellRange<TRowId, TColumnId> | null;
  readonly editing: EditingSession<TRowId, TColumnId> | null;
  /** Increases on any snapshot change, including selection and editing. */
  readonly version: number;
  /**
   * Increases only when row/column data or the view changes (cell commits, clipboard batches,
   * `updateView`), never on a selection-only change. Clipboard plans are validated against it.
   */
  readonly dataVersion: number;
};

export type GridStateListener<TRow, TRowId, TColumnId> = (
  state: GridState<TRow, TRowId, TColumnId>,
) => void;

export type GridCellListener = () => void;

export type GridRangeListener = () => void;

export type CellSubscriptions<TRowId, TColumnId> = Map<
  TRowId,
  Map<TColumnId, Set<GridCellListener>>
>;

/**
 * Shared mutable store context. Reassigned fields are read as `k.field`; fields declared
 * `readonly` keep their identity for the life of the store and may be destructured.
 */
export type StoreKernelData<TRow, TRowId, TColumnId> = {
  readonly rowsById: Map<TRowId, TRow>;
  readonly columnsById: Map<TColumnId, GridColumn<TRow, TColumnId>>;
  capabilities: ResolvedGridCapabilities;
  editabilityResolver: CellEditabilityResolver<TRow, TRowId, TColumnId> | undefined;
  rows: readonly TRow[];
  columns: readonly GridColumn<TRow, TColumnId>[];
  rowOrderIndex: Map<TRowId, number>;
  columnOrderIndex: Map<TColumnId, number>;
  navigationOrder: GridNavigationOrder<TRowId, TColumnId>;
  state: GridState<TRow, TRowId, TColumnId>;
  selectionState: GridSelectionState<TRowId, TColumnId>;
  cachedRange: ResolvedCellRange<TRowId, TColumnId> | null;
  readonly stateListeners: Set<GridStateListener<TRow, TRowId, TColumnId>>;
  readonly rangeListeners: Set<GridRangeListener>;
  readonly cellSubscriptions: CellSubscriptions<TRowId, TColumnId>;
  readonly cellDataVersions: Map<TRowId, Map<TColumnId, number>>;
  readonly pendingUpdates: Array<() => void>;
  /** Number of distinct cells with at least one subscriber (range diffing picks a strategy by it). */
  observedCellCount: number;
  /**
   * True for synthetic rows (group headers, footers) that the row pipeline injected into the
   * displayed rows. They are never editable and are not passed to application row callbacks.
   */
  isSyntheticRow: (row: TRow) => boolean;
  /** Called by dispose; lets in-flight operations abort their signals. */
  readonly disposeCallbacks: Set<() => void>;
  /** Observers of committed data changes (clipboard, history, edits, module writes). */
  readonly dataChangeHooks: Set<(cells: readonly CellAddress<TRowId, TColumnId>[]) => void>;
  /** Observers notified after an edit session finished (commit or cancel), outside notification. */
  readonly editEndHooks: Set<() => void>;
  readonly listenerGuard: ListenerGuard;
  readonly rowHeaderSelectionListeners: Map<TRowId, Set<() => void>>;
  readonly columnHeaderSelectionListeners: Map<TColumnId, Set<() => void>>;
  isNotifying: boolean;
  disposed: boolean;
  /** Write lock shared by clipboard batches, clear, and history apply. */
  batchApplyInFlight: boolean;
};

export type KernelBasicsApi<TRowId, TColumnId> = {
  ensureActive(): void;
  getCellSubscriptions(address: CellAddress<TRowId, TColumnId>): Set<GridCellListener> | undefined;
};
