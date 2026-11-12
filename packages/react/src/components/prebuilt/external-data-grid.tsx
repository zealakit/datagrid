import { useMemo, useRef } from "react";
import type { ReactElement } from "react";
import { useDataGridView } from "../../hooks/hooks";
import { useIsomorphicLayoutEffect } from "../../use-isomorphic-layout-effect";
import type { DataGrid as DataGridInstance } from "../../types";
import { PrebuiltGridView } from "./prebuilt-grid-view";
import { resolveSimplePresentationFeatures } from "./simple-features";
import { toExternalColumn } from "./simple-data-grid-helpers";
import type { DataGridExternalProps } from "./simple-types";

/**
 * External-instance Prebuilt grid: renders an instance created with
 * `createDataGrid`. This component never creates or disposes that instance;
 * rows, columns, capabilities, editing, and history stay owned by the caller.
 */
export function ExternalDataGrid<TRow, TRowId>(
  props: DataGridExternalProps<TRow, TRowId>,
): ReactElement {
  const {
    instance,
    grid: gridProp,
    features,
    rowProps,
    getRowHeader,
    onGridReady,
    emptyState,
    className,
    style,
    ...rest
  } = props;

  if (instance !== undefined && gridProp !== undefined) {
    throw new Error("DataGrid accepts either `instance` or deprecated `grid`, not both.");
  }

  const grid = instance ?? gridProp;

  if (!grid) {
    throw new Error("DataGrid external mode requires an `instance` (or deprecated `grid`) prop.");
  }

  const view = useDataGridView(grid);
  const columns = useMemo(() => view.columns.map(toExternalColumn), [view.columns]);
  const capabilities = grid.getCapabilities();
  const selection = !capabilities.selectable
    ? false
    : capabilities.rangeSelectable
      ? "range"
      : "cell";
  const { rowResizing, rowHeaders, columnResizing } = resolveSimplePresentationFeatures(features);
  const onGridReadyRef = useRef(onGridReady);
  onGridReadyRef.current = onGridReady;
  const readyGridRef = useRef<DataGridInstance<TRow, TRowId, string> | null>(null);

  useIsomorphicLayoutEffect(() => {
    if (readyGridRef.current === grid) {
      return;
    }

    readyGridRef.current = grid;
    onGridReadyRef.current?.(grid);
  }, [grid]);

  return (
    <PrebuiltGridView
      grid={grid}
      rows={view.rows}
      rowIds={view.rowIds}
      columns={columns}
      selection={selection}
      rowHeaders={rowHeaders}
      columnResizing={columnResizing}
      rowResizing={rowResizing}
      {...(rowProps ? { rowProps } : {})}
      {...(getRowHeader ? { getRowHeader } : {})}
      {...(emptyState !== undefined ? { emptyState } : {})}
      {...(className !== undefined ? { className } : {})}
      {...(style !== undefined ? { style } : {})}
      tableProps={rest}
    />
  );
}
