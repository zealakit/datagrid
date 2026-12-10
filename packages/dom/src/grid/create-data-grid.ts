import { cellAddressesEqual } from "@zealakit/datagrid/foundation";
import { createGridStore } from "@zealakit/datagrid/grid";
import { CORE_MODULE } from "../shared/core-module.js";
import { applyRowPatch } from "@zealakit/datagrid/view";
import type { GridColumn as CoreGridColumn } from "@zealakit/datagrid/view";
import { emitGridAnnouncement } from "../shared/announcement-events.js";
import { toHistoryResult } from "../shared/commands.js";
import { createFillMethods } from "../fill/fill-methods.js";
import { createClipboardMethods } from "../clipboard/clipboard-methods.js";
import { createHeaderSelectionMethods } from "../selection/header-selection-methods.js";
import { resolveEmbeddedOptions } from "./embedded-preset.js";
import { createColumnMappers, toPublicState } from "./mappers.js";
import { createSizingMethods } from "../sizing/sizing-methods.js";
import { createFocusManager } from "../shared/focus-manager.js";
import { registerInternal, unregisterInternal } from "../shared/internal.js";
import {
  createRowIdAuditor,
  isDevelopment,
  trackGridCreated,
  trackGridDisposed,
  warnOnce,
} from "../diagnostics/diagnostics.js";
import { createServerDataGrid } from "../server/server-data.js";
import type { DataGridOperationContext, DataGridServerApi } from "../types/index.js";
import type { DataGrid, DataGridColumn, DataGridOptions, DataGridView } from "../types/index.js";

export function createDataGrid<TRow, TRowId, TColumnId>(
  options: DataGridOptions<TRow, TRowId, TColumnId>,
): DataGrid<TRow, TRowId, TColumnId> {
  if (options.dataSource) {
    return createServerDataGrid(options, createBaseDataGrid);
  }

  return createBaseDataGrid(options);
}

function createBaseDataGrid<TRow, TRowId, TColumnId>(
  options: DataGridOptions<TRow, TRowId, TColumnId>,
  extra?: { readonly server?: DataGridServerApi<TRowId, TColumnId> },
): DataGrid<TRow, TRowId, TColumnId> {
  const initialRows: readonly TRow[] = options.rows ?? [];
  let trackedLive = isDevelopment();
  const diagnosticsOwner = {};
  const auditRowIds = createRowIdAuditor(options.getRowId, diagnosticsOwner);

  if (isDevelopment()) {
    trackGridCreated();

    if (options.history?.enabled && !options.commitCellChanges) {
      warnOnce(
        "history-without-commit",
        "History is enabled but commitCellChanges is missing, so undo/redo cannot write data. " +
          "Provide commitCellChanges or disable history.",
        diagnosticsOwner,
      );
    }
  }

  auditRowIds(initialRows);

  const columnsById = new Map<TColumnId, DataGridColumn<TRow, TRowId, TColumnId>>();
  options.columns.forEach((column) => {
    columnsById.set(column.id, column);
  });
  const coreColumnsById = new Map<TColumnId, CoreGridColumn<TRow, TColumnId>>();
  const { toCoreColumns, toCellChange, toEditContext } = createColumnMappers(
    columnsById,
    coreColumnsById,
  );
  const cellActivationMode =
    options.cellActivationMode === "double-click" ? "double-click" : "single-click";
  const disposeListeners = new Set<() => void>();

  let currentRows = initialRows;
  let currentColumns = options.columns;
  let currentCoreColumns = toCoreColumns(options.columns);
  let currentView: DataGridView<TRow, TRowId, TColumnId> = Object.freeze({
    rows: currentRows,
    columns: Object.freeze([...currentColumns]),
    rowIds: Object.freeze([]),
    columnIds: Object.freeze([]),
    version: 0,
  });
  const viewListeners = new Set<() => void>();

  currentCoreColumns.forEach((column) => {
    coreColumnsById.set(column.id, column);
  });

  const validateEdit = options.validateEdit;
  const commitEdit = options.commitEdit;
  const validateCellChange = options.validateCellChange;
  const commitCellChanges = options.commitCellChanges;

  const resolvedEmbedded = resolveEmbeddedOptions(options.embedded);
  const effectiveFormulaGuard =
    options.formulaGuard ?? (resolvedEmbedded ? "prefix-quote" : undefined);
  const store = createGridStore<TRow, TRowId, TColumnId>({
    rows: currentRows,
    columns: currentCoreColumns,
    getRowId: options.getRowId,
    ...(validateEdit
      ? {
          validateEdit: (context) => validateEdit(toEditContext(context)),
        }
      : {}),
    ...(commitEdit
      ? {
          commitEdit: (context) => commitEdit(toEditContext(context)),
        }
      : {}),
    ...(validateCellChange
      ? {
          validateCellChange: (change, context) =>
            validateCellChange(toCellChange(change), context as DataGridOperationContext),
        }
      : {}),
    ...(options.validateCellChanges
      ? {
          validateCellChanges: (changes, context) =>
            (options.validateCellChanges as NonNullable<typeof options.validateCellChanges>)(
              changes.map((change) => toCellChange(change)),
              context as DataGridOperationContext,
            ),
        }
      : {}),
    ...(options.rowModel ? { rowModel: options.rowModel } : {}),
    ...(options.formulaGuard ? { formulaGuard: options.formulaGuard } : {}),
    ...(options.pasteValidationConcurrency !== undefined
      ? { pasteValidationConcurrency: options.pasteValidationConcurrency }
      : {}),
    ...(commitCellChanges
      ? {
          commitCellChanges: (changes, context) =>
            commitCellChanges(
              changes.map((change) => toCellChange(change)),
              context as DataGridOperationContext,
            ),
        }
      : {}),
    ...(effectiveFormulaGuard !== undefined ? { formulaGuard: effectiveFormulaGuard } : {}),
    ...(options.history ? { history: options.history } : {}),
    ...(options.sizing ? { sizing: options.sizing } : {}),
    ...(options.headers ? { headers: options.headers } : {}),
    ...(options.capabilities ? { capabilities: options.capabilities } : {}),
    ...(options.isCellEditable ? { isCellEditable: options.isCellEditable } : {}),
    ...(options.modules && options.modules.length > 0
      ? {
          modules: options.modules.map((module) => {
            // Built-in modules (sorting, filtering, search) are Core modules registered directly.
            const core = (module as { [CORE_MODULE]?: unknown })[CORE_MODULE];

            if (core) {
              return core as never;
            }

            return {
              name: module.name,
              init: (coreKernel) =>
                module.init({
                  getState: () => toPublicState(coreKernel.getState()),
                  getView: () => currentView,
                  getCapabilities: () => coreKernel.getCapabilities(),
                  isCellEditable: (cell) => coreKernel.isCellEditable(cell),
                  notifyCells: (cells) => coreKernel.notifyCells(cells),
                  touchDataCells: (cells) =>
                    coreKernel.touchDataCells(cells.map((cell) => ({ cell }))),
                  commitCellChanges: (changes) =>
                    coreKernel.commitCellChanges(
                      changes.map((change) => {
                        const column = coreColumnsById.get(change.column.id);

                        if (!column) {
                          throw new Error("Column definition is missing for a module write.");
                        }

                        return { ...change, column };
                      }),
                    ),
                }),
            };
          }),
        }
      : {}),
  });

  // Read-through view of Core's row map: components only call `get`/`has`, so the adapter does not
  // keep (and rebuild on every update) a second copy of every row.
  const rowsById = {
    get: (rowId: TRowId) => store.getRow(rowId),
    has: (rowId: TRowId) => store.getRow(rowId) !== undefined,
  } as unknown as ReadonlyMap<TRowId, TRow>;

  currentRows = store.getState().rows;
  const initialOrder = store.getNavigationOrder();
  currentView = Object.freeze({
    rows: currentRows,
    columns: currentView.columns,
    rowIds: initialOrder.rowIds,
    columnIds: initialOrder.columnIds,
    version: 0,
  });

  const virtualization = options.virtualization;
  const focus = createFocusManager<TRowId, TColumnId>({
    isCurrentCell: (cell) => cellAddressesEqual(store.getState().activeCell, cell),
    ...(virtualization?.scrollToCell ? { scrollToCell: virtualization.scrollToCell } : {}),
    ...(virtualization?.focusTimeoutMs !== undefined
      ? { focusTimeoutMs: virtualization.focusTimeoutMs }
      : {}),
    ...(resolvedEmbedded
      ? {
          preventScroll: resolvedEmbedded.preventScrollOnFocus,
          allowPassiveFocusFallback: resolvedEmbedded.allowPassiveFocusFallback,
        }
      : {}),
  });
  // Row changes that do not come from `grid.updateView` (sorting/filtering/paging recomputes)
  // refresh the public view here. `updateView` handles its own refresh, so it sets the flag.
  let applyingUpdateView = false;

  store.subscribeView(() => {
    if (applyingUpdateView) {
      return;
    }

    const order = store.getNavigationOrder();

    currentRows = store.getState().rows;
    currentView = Object.freeze({
      rows: currentRows,
      columns: currentView.columns,
      rowIds: order.rowIds,
      columnIds: order.columnIds,
      version: store.getState().version,
    });

    for (const listener of [...viewListeners]) {
      listener();
    }

    // If the focused row left the view, keep focus on the (clamped) active cell.
    queueMicrotask(() => {
      if (resolvedEmbedded && !resolvedEmbedded.allowPassiveFocusFallback) {
        focus.focusFallback();
        return;
      }
      const active = store.getState().activeCell;

      if (active && (document.activeElement === null || document.activeElement === document.body)) {
        void focus.requestFocus(active, "restore");
      } else {
        focus.focusFallback();
      }
    });
  });

  let cachedCoreState = store.getState();
  let cachedPublicState = toPublicState(cachedCoreState);

  // oxlint-disable-next-line prefer-const -- assigned after the methods that close over it
  let grid!: DataGrid<TRow, TRowId, TColumnId>;
  const clipboardMethods = createClipboardMethods(store, () => grid);
  const fillMethods = createFillMethods(store);
  const headerSelectionMethods = createHeaderSelectionMethods(store);
  const sizingMethods = createSizingMethods(store);

  grid = {
    ...(extra?.server ? { server: extra.server } : {}),
    embedded: resolvedEmbedded,
    get rows() {
      return currentView.rows;
    },
    get columns() {
      return currentView.columns;
    },
    getCapabilities() {
      return store.getCapabilities();
    },
    patchRows(patch) {
      const order = store.getNavigationOrder();

      return grid.updateView({
        rows: applyRowPatch(
          store.getState().rows,
          (rowId) => {
            const index = order.getRowIndex(rowId);

            return index === -1 ? undefined : index;
          },
          patch,
          options.getRowId,
        ),
      });
    },
    getModule(name) {
      return store.getModule(name) as never;
    },
    setCapabilities(next) {
      return store.setCapabilities(next);
    },
    setCellEditabilityResolver(resolver) {
      return store.setCellEditabilityResolver(resolver);
    },
    getCellActivationMode() {
      return cellActivationMode;
    },
    isCellEditable(cell) {
      return store.isCellEditable(cell);
    },
    getState() {
      const coreState = store.getState();

      if (coreState !== cachedCoreState) {
        cachedCoreState = coreState;
        cachedPublicState = toPublicState(coreState);
      }

      return cachedPublicState;
    },
    subscribe(listener) {
      return store.subscribe(() => listener());
    },
    subscribeCell(cell, listener) {
      return store.subscribeCell(cell, listener);
    },
    updateView(update) {
      const previousActiveCell = store.getState().activeCell;
      const nextColumnsById = update.columns
        ? new Map(update.columns.map((column) => [column.id, column] as const))
        : null;
      const focusedElement =
        typeof document === "undefined"
          ? null
          : document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null;
      const focusedCell = focusedElement ? focus.getCellForElement(focusedElement) : null;
      const nextCoreColumns = update.columns ? toCoreColumns(update.columns) : undefined;
      applyingUpdateView = true;

      let result: ReturnType<typeof store.updateView>;

      try {
        result = store.updateView({
          ...(update.rows ? { rows: update.rows } : {}),
          ...(nextCoreColumns ? { columns: nextCoreColumns } : {}),
        });
      } finally {
        applyingUpdateView = false;
      }

      if (result.status !== "updated") {
        return result;
      }

      const nextRows = store.getState().rows;

      if (update.rows) {
        auditRowIds(update.rows);
      }

      currentRows = nextRows;

      if (update.columns) {
        currentColumns = update.columns;
        currentCoreColumns = nextCoreColumns as readonly CoreGridColumn<TRow, TColumnId>[];
        columnsById.clear();
        coreColumnsById.clear();
        nextColumnsById?.forEach((column, columnId) => {
          columnsById.set(columnId, column);
        });
        currentCoreColumns.forEach((column) => {
          coreColumnsById.set(column.id, column);
        });
      }

      const order = store.getNavigationOrder();
      currentView = Object.freeze({
        rows: currentRows,
        columns: Object.freeze([...currentColumns]),
        rowIds: order.rowIds,
        columnIds: order.columnIds,
        version: result.version,
      });

      for (const listener of [...viewListeners]) {
        listener();
      }

      if (focusedCell) {
        const focusedStillValid =
          rowsById.has(focusedCell.rowId) && columnsById.has(focusedCell.columnId);
        const focusWasActive =
          previousActiveCell !== null && cellAddressesEqual(focusedCell, previousActiveCell);

        if (!focusedStillValid || (focusWasActive && result.selection !== "preserved")) {
          const nextActive = store.getState().activeCell;

          if (nextActive) {
            void focus.requestFocus(nextActive, "restore");
          } else {
            focus.focusFallback();
          }
        }
      }

      return result;
    },
    getView() {
      return currentView;
    },
    subscribeView(listener) {
      viewListeners.add(listener);

      return () => {
        viewListeners.delete(listener);
      };
    },
    selectCell(cell) {
      store.selectCell(cell);
    },
    beginEdit(cell, beginOptions) {
      return store.beginEdit(cell, beginOptions);
    },
    updateDraft(sessionId, value) {
      return store.updateDraft(sessionId, value);
    },
    commitEdit(sessionId) {
      return store.commitEdit(sessionId);
    },
    cancelEdit(sessionId) {
      return store.cancelEdit(sessionId);
    },
    getRange() {
      return store.getRange();
    },
    setRange(anchor, focusCell) {
      return store.setRange(anchor, focusCell);
    },
    extendRange(focusCell) {
      return store.extendRange(focusCell);
    },
    replaceRange(range) {
      return store.replaceRange(range);
    },
    collapseRange() {
      return store.collapseRange();
    },
    clearRange() {
      return store.clearRange();
    },
    isCellInRange(cell) {
      return store.isCellInRange(cell);
    },
    clearHistory() {
      store.clearHistory();
    },
    undo() {
      return store.undo().then((result) => {
        if (result.status === "undone") {
          emitGridAnnouncement(grid, { type: "history", action: "undo" });
        }

        return toHistoryResult(result);
      });
    },
    redo() {
      return store.redo().then((result) => {
        if (result.status === "redone") {
          emitGridAnnouncement(grid, { type: "history", action: "redo" });
        }

        return toHistoryResult(result);
      });
    },
    ...clipboardMethods,
    ...fillMethods,
    ...headerSelectionMethods,
    ...sizingMethods,
    dispose() {
      focus.clear();
      viewListeners.clear();
      store.dispose();

      if (trackedLive) {
        trackedLive = false;
        trackGridDisposed();
      }

      unregisterInternal(grid);

      for (const listener of [...disposeListeners]) {
        listener();
      }

      disposeListeners.clear();
    },
    getCellAlignment: store.getCellAlignment,
    setCellAlignment: store.setCellAlignment,
    setCellsAlignment: store.setCellsAlignment,
    clearCellAlignment: store.clearCellAlignment,
    clearAllCellAlignments: store.clearAllCellAlignments,
  };

  registerInternal(grid, {
    store,
    focus,
    rowsById,
    columnsById,
    ...(options.sizing?.autoFit ? { autoFit: options.sizing.autoFit } : {}),
    subscribeDispose(listener) {
      disposeListeners.add(listener);

      return () => {
        disposeListeners.delete(listener);
      };
    },
  });

  return Object.freeze(grid);
}
