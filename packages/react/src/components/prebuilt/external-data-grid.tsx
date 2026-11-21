import { useMemo, useRef } from "react";
import type { ReactElement } from "react";
import { useDataGridView, useDataGridCapabilities } from "../../state/hooks.js";
import { useIsomorphicLayoutEffect } from "../../shared/use-isomorphic-layout-effect.js";
import type { DataGrid as DataGridInstance } from "../../types/index.js";
import {
  resolveColumnLayoutFeatures,
  resolveFilteringFeatures,
  resolveGroupingFeatures,
  resolveFillHandle,
  resolveVirtualization,
  resolveRowFeatures,
} from "./features.js";
import { PrebuiltGridView } from "./view/prebuilt-grid-view.js";
import { resolveSimplePresentationFeatures } from "./features.js";
import { toExternalColumn } from "./data-grid-helpers.js";
import type { DataGridExternalProps } from "./types.js";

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
    features,
    editingBehavior,
    contextMenu,
    frozenLayout,
    rowProps,
    getRowHeader,
    onGridReady,
    emptyState,
    className,
    style,
    ...rest
  } = props;

  if (!instance) {
    throw new Error("DataGrid external mode requires an `instance` prop.");
  }

  const grid = instance;

  const view = useDataGridView(grid);
  const columns = useMemo(() => view.columns.map(toExternalColumn), [view.columns]);
  const capabilities = useDataGridCapabilities(grid);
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
      {...(resolveVirtualization(features)
        ? { virtualization: resolveVirtualization(features) as never }
        : {})}
      {...(resolveFillHandle(features) ? { fillHandle: resolveFillHandle(features) as never } : {})}
      {...(resolveRowFeatures(features)
        ? { rowFeatures: resolveRowFeatures(features) as never }
        : {})}
      {...(resolveColumnLayoutFeatures(features)
        ? { columnLayout: resolveColumnLayoutFeatures(features) as never }
        : {})}
      {...(resolveGroupingFeatures(features)
        ? { grouping: resolveGroupingFeatures(features) as never }
        : {})}
      {...(resolveFilteringFeatures(features)
        ? { filtering: resolveFilteringFeatures(features) as never }
        : {})}
      {...(editingBehavior !== undefined ? { editingBehavior } : {})}
      {...(contextMenu !== undefined ? { contextMenu } : {})}
      {...(frozenLayout !== undefined ? { frozenLayout } : {})}
      {...(rowProps ? { rowProps } : {})}
      {...(getRowHeader ? { getRowHeader } : {})}
      {...(emptyState !== undefined ? { emptyState } : {})}
      {...(className !== undefined ? { className } : {})}
      {...(style !== undefined ? { style } : {})}
      tableProps={rest}
    />
  );
}
