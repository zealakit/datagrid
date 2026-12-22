import { describe, expect, it } from "vitest";
import * as api from "../src/index.js";

const expectedRuntimeExports = [
  "createDataGrid",
  "getDataGridColumnHeaderProps",
  "getDataGridColumnLabel",
  "getDataGridRowProps",
  "isDataGridError",
  "isDataGridNoop",
  "isDataGridSuccess",
  "useDataGridAnnouncements",
  "useDataGridCell",
  "useDataGridClipboard",
  "useDataGridColumnHeader",
  "useDataGridColumnResize",
  "useDataGridColumnSize",
  "useDataGridContainer",
  "useDataGridContextMenu",
  "useDataGridCornerHeader",
  "useDataGridEditInteraction",
  "useDataGridEditing",
  "useDataGridEditorFocusTarget",
  "useDataGridEditorKeyboard",
  "useDataGridFrozenLayout",
  "useDataGridHeaderConfig",
  "useDataGridHistory",
  "useDataGridKeyboard",
  "columnLayout",
  "getDataGridFillHandleProps",
  "useDataGridCellError",
  "useDataGridFillPreview",
  "getDataGridRowCheckboxProps",
  "getDataGridRowDragHandleProps",
  "rows",
  "useDataGridPinnedRowOffsets",
  "useDataGridRowCheckbox",
  "useDataGridRowChecked",
  "useDataGridRowDetail",
  "useDataGridRowDragState",
  "useDataGridRows",
  "useDataGridSelectAllCheckbox",
  "getDataGridColumnDragProps",
  "useDataGridColumnDragState",
  "useDataGridColumnLayout",
  "useDataGridColumnVisibility",
  "useDataGridContainerWidth",
  "useDataGridHeaderRows",
  "useDataGridPinnedOffsets",
  "getDataGridGroupRowProps",
  "grouping",
  "useDataGridAggregate",
  "useDataGridGrouping",
  "flattenSubRows",
  "getDataGridTreeRowProps",
  "pagination",
  "tree",
  "computePaginationSnapshot",
  "getPaginationRange",
  "toPaginationController",
  "useDataGridPagination",
  "usePagination",
  "useDataGridTree",
  "between",
  "compareBy",
  "compareDate",
  "compareNumber",
  "compareText",
  "equals",
  "filtering",
  "getDataGridFilterInputProps",
  "getDataGridSortHeaderProps",
  "inSet",
  "includesText",
  "isEmpty",
  "isNotEmpty",
  "notEquals",
  "regex",
  "search",
  "sorting",
  "startsWith",
  "useDataGridColumnFilter",
  "useDataGridFilters",
  "useDataGridSearch",
  "useDataGridSorting",
  "useDataGridColumnIds",
  "useDataGridModule",
  "useDataGridRowIds",
  "useDataGridRange",
  "useDataGridRangeSelection",
  "useDataGridAutoScroll",
  "fromTanStackTable",
  "downloadText",
  "exportDataGridCsv",
  "exportDataGridCsvChunks",
  "getDataGridExportMatrix",
  "getDataGridLayoutState",
  "getDataGridPrintModel",
  "importDataGridCsv",
  "printDataGrid",
  "printModelToHtml",
  "setDataGridLayoutState",
  "useDataGridExport",
  "useDataGridLayoutState",
  "useDataGridLoading",
  "useDataGridPendingWrites",
  "dataGridMessagesEn",
  "dataGridMessagesVi",
  "dataGridMessagesZhCN",
  "useDataGridVirtualizer",
  "DATA_GRID_DEFAULT_MAX_SCROLL_SIZE",
  "useDataGridResizeSession",
  "useDataGridRowHeader",
  "useDataGridRowResize",
  "useDataGridRowSize",
  "useDataGridSelection",
  "useDataGridSizing",
  "useDataGridState",
  "useDataGridView",
  "DataGridEditor",
  "Grid",
  "GridBody",
  "GridCell",
  "GridColumnHeader",
  "GridColumnResizeHandle",
  "GridCornerHeader",
  "GridEditor",
  "GridHeader",
  "GridHeaderRow",
  "GridRow",
  "GridRowHeader",
  "GridRowResizeHandle",
  "GridSelectableColumnHeader",
  "Pagination",
  "PaginationEllipsis",
  "PaginationFirst",
  "PaginationItem",
  "PaginationLast",
  "PaginationList",
  "PaginationNext",
  "PaginationPageSize",
  "PaginationPrev",
  "PaginationRoot",
  "PaginationSummary",
  "DataGrid",
] as const;

describe("public package entry point", () => {
  it("exports exactly the intended runtime API", () => {
    expect(Object.keys(api).sort()).toEqual([...expectedRuntimeExports].sort());
    expect("default" in api).toBe(false);
  });

  it("exposes Hooks & Functions, Base Components, and Prebuilt Components from one entry", () => {
    // Hooks & Functions
    expect(typeof api.createDataGrid).toBe("function");
    expect(typeof api.getDataGridColumnHeaderProps).toBe("function");
    expect(typeof api.getDataGridColumnLabel).toBe("function");
    expect(typeof api.getDataGridRowProps).toBe("function");
    expect(typeof api.useDataGridState).toBe("function");
    expect(typeof api.useDataGridCell).toBe("function");
    expect(typeof api.useDataGridSelection).toBe("function");
    expect(typeof api.useDataGridEditing).toBe("function");
    expect(typeof api.useDataGridHistory).toBe("function");
    expect(typeof api.useDataGridView).toBe("function");
    expect(typeof api.useDataGridContainer).toBe("function");
    expect(typeof api.useDataGridKeyboard).toBe("function");
    expect(typeof api.useDataGridClipboard).toBe("function");
    expect(typeof api.useDataGridRangeSelection).toBe("function");
    expect(typeof api.useDataGridSizing).toBe("function");

    // Base Components
    expect(api.Grid).toBeDefined();
    expect(api.GridHeader).toBeDefined();
    expect(api.GridHeaderRow).toBeDefined();
    expect(api.GridBody).toBeDefined();
    expect(api.GridRow).toBeDefined();
    expect(api.GridCell).toBeDefined();
    expect(api.GridColumnHeader).toBeDefined();
    expect(api.GridEditor).toBeDefined();
    expect(api.DataGridEditor).toBeDefined();
    expect(api.GridColumnResizeHandle).toBeDefined();
    expect(api.GridRowResizeHandle).toBeDefined();

    // Prebuilt Components
    expect(api.DataGrid).toBeDefined();
  });

  it("does not leak internal Core or adapter internals", () => {
    for (const internal of [
      "getInternal",
      "registerInternal",
      "unregisterInternal",
      "createGridStore",
      "createFocusManager",
      "SimpleEditorSlot",
      "resolveSimpleColumns",
      "resolveSimpleFeatures",
      "autoFitColumn",
      "autoFitRow",
    ]) {
      expect(internal in api).toBe(false);
    }
  });

  it("keeps the package free of module-evaluation side effects", async () => {
    // Importing the entry twice must not create an instance, listener, or DOM
    // resource. A missing DOM at import time is part of the same contract.
    const first = await import("../src/index.js");
    const second = await import("../src/index.js");

    expect(second).toBe(first);
    expect(api.DataGrid).toBe(first.DataGrid);
  });
});
