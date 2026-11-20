import { useDataGridCapabilities } from "../state/hooks.js";
import { useCallback, useEffect, useMemo, useRef } from "react";
import type { KeyboardEventHandler, PointerEventHandler } from "react";
import { getInternal } from "../shared/internal.js";
import type { DataGrid, DataGridHeaderProps } from "../types/index.js";

const ROW_HEADER_SELECTOR = "[data-data-grid-row-header]";
const COLUMN_HEADER_SELECTOR = "[data-data-grid-column-header]";
const HEADER_RESIZE_STEP = 8;

type HeaderSelectionKind = "row" | "column";

type HeaderInteractionOptions<TRowId, TColumnId> = {
  readonly kind: HeaderSelectionKind;
  readonly id: TRowId | TColumnId;
  readonly index: number;
  readonly selected: boolean;
};

export function useHeaderSelectionInteraction<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  options: HeaderInteractionOptions<TRowId, TColumnId>,
): DataGridHeaderProps {
  const internal = getInternal(grid);
  const capabilities = useDataGridCapabilities(grid);
  const cleanupRef = useRef<(() => void) | null>(null);
  const { kind, id, index, selected } = options;

  const finish = useCallback((): void => {
    cleanupRef.current?.();
    cleanupRef.current = null;
  }, []);

  useEffect(() => () => finish(), [finish]);

  const selectCurrent = useCallback((): void => {
    if (
      !capabilities.selectable ||
      !capabilities.rangeSelectable ||
      internal.store.getState().editing
    ) {
      return;
    }

    if (kind === "row") {
      grid.selectRow(id as TRowId);
    } else {
      grid.selectColumn(id as TColumnId);
    }
  }, [capabilities, grid, id, internal, kind]);

  const onPointerDown = useCallback<PointerEventHandler<HTMLElement>>(
    (event) => {
      if (
        event.button !== 0 ||
        event.isPrimary === false ||
        !capabilities.selectable ||
        !capabilities.rangeSelectable ||
        internal.store.getState().editing !== null
      ) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      event.currentTarget.focus({ preventScroll: true });
      selectCurrent();

      const anchorId = id;
      const pointerId = event.pointerId;
      const selector = kind === "row" ? ROW_HEADER_SELECTOR : COLUMN_HEADER_SELECTOR;
      const dataKey = kind === "row" ? "data-data-grid-row-index" : "data-data-grid-column-index";
      const previousUserSelect = document.body.style.userSelect;
      document.body.style.userSelect = "none";

      const handleMove = (nativeEvent: PointerEvent): void => {
        if (nativeEvent.pointerId !== pointerId) {
          return;
        }

        const target = document
          .elementFromPoint(nativeEvent.clientX, nativeEvent.clientY)
          ?.closest<HTMLElement>(selector);
        const rawIndex =
          target?.dataset[
            dataKey === "data-data-grid-row-index" ? "dataGridRowIndex" : "dataGridColumnIndex"
          ];

        if (rawIndex === undefined) {
          return;
        }

        const index = Number(rawIndex);

        if (!Number.isInteger(index)) {
          return;
        }

        if (kind === "row") {
          const rowId = internal.store.getNavigationOrder().rowIds[index];

          if (rowId !== undefined) {
            grid.selectRows(anchorId as TRowId, rowId);
          }
        } else {
          const columnId = internal.store.getNavigationOrder().columnIds[index];

          if (columnId !== undefined) {
            grid.selectColumns(anchorId as TColumnId, columnId);
          }
        }
      };

      const handleUp = (nativeEvent: PointerEvent): void => {
        if (nativeEvent.pointerId === pointerId) {
          cleanup();
        }
      };

      const handleCancel = (nativeEvent: PointerEvent): void => {
        if (nativeEvent.pointerId === pointerId) {
          cleanup();
        }
      };

      // A pointerup outside the window or in another frame never reaches us; losing focus ends the drag.
      const handleBlur = (): void => {
        cleanup();
      };

      const cleanup = (): void => {
        window.removeEventListener("blur", handleBlur);
        window.removeEventListener("pointermove", handleMove);
        window.removeEventListener("pointerup", handleUp);
        window.removeEventListener("pointercancel", handleCancel);
        document.body.style.userSelect = previousUserSelect;
      };

      window.addEventListener("pointermove", handleMove);
      window.addEventListener("pointerup", handleUp);
      window.addEventListener("pointercancel", handleCancel);
      window.addEventListener("blur", handleBlur);
      cleanupRef.current = cleanup;
    },
    [capabilities, grid, id, internal, kind, selectCurrent],
  );

  const onKeyDown = useCallback<KeyboardEventHandler<HTMLElement>>(
    (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        event.stopPropagation();
        selectCurrent();
        return;
      }

      if (event.shiftKey) {
        let delta = 0;

        if (kind === "column") {
          if (event.key === "ArrowLeft") {
            delta = -HEADER_RESIZE_STEP;
          } else if (event.key === "ArrowRight") {
            delta = HEADER_RESIZE_STEP;
          }
        } else if (event.key === "ArrowUp") {
          delta = -HEADER_RESIZE_STEP;
        } else if (event.key === "ArrowDown") {
          delta = HEADER_RESIZE_STEP;
        }

        if (delta === 0) {
          return;
        }

        event.preventDefault();
        event.stopPropagation();

        if (kind === "column") {
          const size = grid.getColumnSize(id as TColumnId);

          if (size) {
            grid.setColumnWidth(id as TColumnId, size.width + delta);
          }
        } else {
          const size = grid.getRowSize(id as TRowId);

          if (size) {
            grid.setRowHeight(id as TRowId, size.height + delta);
          }
        }

        return;
      }

      const delta =
        kind === "row"
          ? event.key === "ArrowDown"
            ? 1
            : event.key === "ArrowUp"
              ? -1
              : 0
          : event.key === "ArrowRight"
            ? 1
            : event.key === "ArrowLeft"
              ? -1
              : 0;

      if (delta === 0) {
        return;
      }

      const gridElement = event.currentTarget.closest('[role="grid"]');
      const headers = gridElement
        ? Array.from(
            gridElement.querySelectorAll<HTMLElement>(
              kind === "row" ? ROW_HEADER_SELECTOR : COLUMN_HEADER_SELECTOR,
            ),
          )
        : [];
      const currentIndex = headers.indexOf(event.currentTarget);
      const next = headers[currentIndex + delta];

      if (next) {
        event.preventDefault();
        event.stopPropagation();
        next.focus();
      }
    },
    [grid, id, kind, selectCurrent],
  );

  return useMemo(
    () => ({
      role: kind === "row" ? "rowheader" : "columnheader",
      "aria-selected": selected,
      tabIndex: index === 0 ? 0 : -1,
      ...(kind === "row"
        ? {
            "data-data-grid-row-header": "" as const,
            "data-data-grid-row-index": index,
          }
        : {
            "data-data-grid-column-header": "" as const,
            "data-data-grid-column-index": index,
          }),
      onPointerDown,
      onKeyDown,
    }),
    [index, kind, onKeyDown, onPointerDown, selected],
  );
}
