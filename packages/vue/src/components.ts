import { defineComponent, h, inject, onScopeDispose, provide, watch } from "vue";
import type { InjectionKey, PropType, VNode } from "vue";
import { createLayer } from "@zealakit/ui-engine";
import { cellAddressesEqual } from "@zealakit/datagrid/foundation";
import { getInternal } from "@zealakit/datagrid-dom/shared/internal";
import { getEmbeddedContainerStyle } from "@zealakit/datagrid-dom/grid/embedded-preset";
import { getDataGridCellStyle } from "@zealakit/datagrid-dom/state/cell-state";
import { attachGridInteractions } from "@zealakit/datagrid-dom/interaction/attach-grid";
import type {
  DataGrid,
  DataGridCellAddress,
  DataGridColumn,
  DataGridKeyboardOptions,
} from "@zealakit/datagrid-dom/types/index";
import { useDataGridCell, useDataGridContainer, useDataGridEditing } from "./composables.js";

// oxlint-disable-next-line typescript/no-explicit-any -- components are generic over the application's IDs
type AnyGrid = DataGrid<any, any, any>;

const GRID_KEY: InjectionKey<AnyGrid> = Symbol("data-grid");

/**
 * Root component. It owns the container registration, the keyboard bridge, pointer range selection
 * (with a temporary window drag) and browser clipboard events for its subtree, and provides the grid to
 * `GridCell` / `DataGridEditor`. The rendered element is chosen with `as` (default `div`).
 */
export const Grid = defineComponent({
  name: "DataGridRoot",
  props: {
    instance: { type: Object as PropType<AnyGrid>, required: true },
    as: { type: String, default: "div" },
    rowCount: { type: Number, default: undefined },
    columnCount: { type: Number, default: undefined },
    keyboardOptions: {
      type: Object as PropType<DataGridKeyboardOptions<never, never>>,
      default: undefined,
    },
  },
  setup(props, { slots }) {
    const grid = props.instance;

    provide(GRID_KEY, grid);

    const { gridAttrs, registerContainer } = useDataGridContainer(grid, {
      rowCount: () => props.rowCount,
      columnCount: () => props.columnCount,
    });
    let detach: (() => void) | null = null;
    const onContainer = (element: unknown): void => {
      registerContainer(element);
      detach?.();
      detach =
        element instanceof HTMLElement
          ? attachGridInteractions(element, grid, {
              keyboardOptions: () => props.keyboardOptions,
            })
          : null;
    };

    onScopeDispose(() => detach?.());

    return () =>
      h(
        props.as,
        {
          ...gridAttrs.value,
          ...(grid.embedded ? { style: getEmbeddedContainerStyle(grid.embedded) } : {}),
          ref: onContainer,
        },
        slots.default?.(),
      );
  },
});

/** A row. `rowIndex` is the one-based position in the full grid (including header rows). */
export const GridRow = defineComponent({
  name: "DataGridRow",
  props: {
    as: { type: String, default: "div" },
    rowIndex: { type: Number, default: undefined },
  },
  setup(props, { slots }) {
    return () =>
      h(
        props.as,
        {
          role: "row",
          ...(props.rowIndex !== undefined &&
          Number.isInteger(props.rowIndex) &&
          props.rowIndex >= 1
            ? { "aria-rowindex": props.rowIndex }
            : {}),
        },
        slots.default?.(),
      );
  },
});

/**
 * A cell. The default slot receives `{ state, cell }`; render the editor inside it with
 * `<DataGridEditor :cell="cell" />` when `state.editing` is set.
 */
export const GridCell = defineComponent({
  name: "DataGridCell",
  props: {
    rowId: { type: null as unknown as PropType<unknown>, required: true },
    columnId: { type: null as unknown as PropType<unknown>, required: true },
    as: { type: String, default: "div" },
  },
  setup(props, { slots }) {
    const grid = inject(GRID_KEY);

    if (!grid) {
      throw new Error("GridCell must be rendered inside <Grid>.");
    }

    const cell = (): DataGridCellAddress<unknown, unknown> => ({
      rowId: props.rowId,
      columnId: props.columnId,
    });
    const { state, cellAttrs, registerCell } = useDataGridCell(grid, cell);

    return () => {
      const cellStyle = getDataGridCellStyle(state.value);
      return h(
        props.as,
        {
          ...cellAttrs.value,
          ...(cellStyle.textAlign !== undefined || cellStyle.verticalAlign !== undefined
            ? { style: cellStyle }
            : {}),
          ref: registerCell,
        },
        slots.default?.({ state: state.value, cell: cell() }),
      );
    };
  },
});

/**
 * Renders the column's editor component only for the cell being edited. Editing completes explicitly
 * (`commit` / `cancel`); unmounting the editor never commits or cancels, so a virtualized remount keeps
 * the Core session and restores focus.
 */
export const DataGridEditor = defineComponent({
  name: "DataGridEditor",
  props: {
    cell: { type: Object as PropType<DataGridCellAddress<unknown, unknown>>, required: true },
    grid: { type: Object as PropType<AnyGrid>, default: undefined },
  },
  setup(props) {
    const grid = props.grid ?? inject(GRID_KEY);

    if (!grid) {
      throw new Error("DataGridEditor needs a grid (inject from <Grid> or pass `grid`).");
    }

    const internal = getInternal(grid);
    const session = useDataGridEditing(grid);
    let focusTarget: HTMLElement | null = null;
    let unregister: (() => void) | null = null;
    const registerFocusTarget = (element: HTMLElement | null): void => {
      unregister?.();
      unregister = null;
      focusTarget = element;

      if (element) {
        unregister = internal.focus.registerCell(props.cell, element);
        queueMicrotask(() => {
          if (element.isConnected) {
            element.focus({ preventScroll: true });
          }
        });
      }
    };

    watch(
      () => session.value,
      (current, _prev, onCleanup) => {
        if (!current || !cellAddressesEqual(current.cell, props.cell) || !focusTarget) {
          return;
        }
        const layer = createLayer({
          element: focusTarget,
          modal: false,
          dismiss: { escapeKey: true, outsidePress: false },
          onDismiss: () => {
            void finish(() => grid.cancelEdit(current.id));
          },
        });
        onCleanup(() => layer.release());
      },
      { flush: "post" },
    );

    onScopeDispose(() => {
      unregister?.();

      // Focus that fell off the removed editor returns to the grid container (not committed or cancelled).
      if (focusTarget?.isConnected && document.activeElement === focusTarget) {
        queueMicrotask(() => internal.focus.focusFallback());
      }
    });

    const finish = async (
      run: () => Promise<{ status: string } | undefined> | { status: string },
    ) => {
      const result = await run();

      if (
        result &&
        (result.status === "committed" ||
          result.status === "unchanged" ||
          result.status === "cancelled")
      ) {
        void internal.focus.requestFocus(props.cell, "restore");
      }

      return result;
    };

    return (): VNode | null => {
      const current = session.value;

      if (!current || !cellAddressesEqual(current.cell, props.cell)) {
        return null;
      }

      const row = internal.rowsById.get(current.cell.rowId);
      const column = internal.columnsById.get(current.cell.columnId) as
        | DataGridColumn<unknown, unknown, unknown>
        | undefined;

      if (row === undefined || !column?.component) {
        return null;
      }

      const errorId = `data-grid-error-${String(current.id)}`;

      return h(column.component as never, {
        value: current.draftValue,
        initialValue: current.initialValue,
        session: current,
        row,
        column,
        error: current.error,
        a11y: {
          editorProps: {
            "aria-invalid": current.error?.phase === "validation",
            ...(current.status !== "editing" ? { "aria-busy": true } : {}),
            ...(current.error ? { "aria-describedby": errorId } : {}),
          },
          errorProps: current.error ? { id: errorId, role: "alert" } : null,
        },
        setValue: (value: unknown) => grid.updateDraft(current.id, value),
        commit: () => finish(() => grid.commitEdit(current.id)),
        commitToRange: () => finish(() => grid.commitEditToRange(current.id)),
        cancel: () => finish(() => grid.cancelEdit(current.id)),
        registerFocusTarget,
      });
    };
  },
});
