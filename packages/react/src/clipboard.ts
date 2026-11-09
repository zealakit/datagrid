import { useCallback, useEffect, useMemo, useRef } from "react";
import type { ClipboardEvent } from "react";
import { parseClipboardText, type ClipboardData } from "@zealamic/data-grid-core";
import { isEditorTarget } from "./editor-target";
import { getInternal } from "./internal";
import type {
  DataGrid,
  DataGridCellChangeError,
  DataGridClipboardFailureReason,
  DataGridClipboardOperationResult,
  DataGridClipboardOptions,
  DataGridClipboardResult,
} from "./types";

type CachedClipboard = {
  readonly text: string;
  readonly data: ClipboardData;
};

function clipboardDimensions(data: ClipboardData): {
  readonly rows: number;
  readonly columns: number;
} {
  return {
    rows: data.rows.length,
    columns: data.rows.reduce((max, row) => Math.max(max, row.length), 0),
  };
}

function failure<TRowId, TColumnId>(
  operation: "copy" | "cut" | "paste",
  reason: DataGridClipboardFailureReason,
  errors?: readonly DataGridCellChangeError<TRowId, TColumnId>[],
  error?: unknown,
): DataGridClipboardOperationResult<TRowId, TColumnId> {
  return {
    operation,
    status: "failed",
    reason,
    ...(errors ? { errors } : {}),
    ...(error === undefined ? {} : { error }),
  };
}

/**
 * Browser clipboard integration for a grid. React owns event wiring and
 * transient internal clipboard data; Core owns planning/serialization and
 * delegates all data writes to the application batch callback.
 */
export function useDataGridClipboard<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  options?: DataGridClipboardOptions<TRowId, TColumnId>,
): DataGridClipboardResult {
  const store = getInternal(grid).store;
  const cacheRef = useRef<CachedClipboard | null>(null);
  const onResult = options?.onResult;
  const emit = useCallback(
    (result: DataGridClipboardOperationResult<TRowId, TColumnId>) => {
      onResult?.(result);
    },
    [onResult],
  );

  useEffect(
    () => () => {
      cacheRef.current = null;
    },
    [],
  );

  const handleCopy = useCallback(
    (event: ClipboardEvent<HTMLElement>) => {
      if (event.defaultPrevented || isEditorTarget(event.target)) {
        return;
      }

      const result = store.copySelection();

      if (result.status !== "copied") {
        emit(failure("copy", "no-selection"));
        return;
      }

      const clipboardData = event.clipboardData;

      if (!clipboardData) {
        emit(failure("copy", "unavailable"));
        return;
      }

      try {
        clipboardData.setData("text/plain", result.text);
      } catch {
        emit(failure("copy", "unavailable"));
        return;
      }

      cacheRef.current = { text: result.text, data: result.data };
      event.preventDefault();
      emit({
        operation: "copy",
        status: "copied",
        ...clipboardDimensions(result.data),
      });
    },
    [emit, store],
  );

  const handleCut = useCallback(
    (event: ClipboardEvent<HTMLElement>) => {
      if (event.defaultPrevented || isEditorTarget(event.target)) {
        return;
      }

      const planned = store.createCutPlan();

      if (planned.status !== "ready") {
        emit(
          failure(
            "cut",
            planned.status === "no-selection" ||
              planned.status === "not-configured" ||
              planned.status === "editing-active"
              ? planned.status
              : "invalid-plan",
          ),
        );
        return;
      }

      const clipboardData = event.clipboardData;

      if (!clipboardData) {
        emit(failure("cut", "unavailable"));
        return;
      }

      try {
        clipboardData.setData("text/plain", planned.plan.text);
      } catch {
        emit(failure("cut", "unavailable"));
        return;
      }

      cacheRef.current = {
        text: planned.plan.text,
        data: planned.plan.data,
      };
      event.preventDefault();

      const dimensions = clipboardDimensions(planned.plan.data);

      void store
        .applyCut(planned.plan)
        .then((result) => {
          if (result.status === "cut" || result.status === "unchanged") {
            emit({
              operation: "cut",
              status: "cut",
              ...dimensions,
              changes: result.status === "cut" ? result.changes.length : 0,
            });
            return;
          }

          if (result.status === "commit-failed") {
            emit(failure("cut", "commit-failed", undefined, result.error));
            return;
          }

          emit(failure("cut", result.status));
        })
        .catch((error: unknown) => {
          emit(failure("cut", "commit-failed", undefined, error));
        });
    },
    [emit, store],
  );

  const handlePaste = useCallback(
    (event: ClipboardEvent<HTMLElement>) => {
      if (event.defaultPrevented || isEditorTarget(event.target)) {
        return;
      }

      const clipboardData = event.clipboardData;

      if (!clipboardData) {
        emit(failure("paste", "unavailable"));
        return;
      }

      let text: string;

      try {
        text = clipboardData.getData("text/plain");
      } catch {
        emit(failure("paste", "unavailable"));
        return;
      }

      let data: ClipboardData;

      if (cacheRef.current?.text === text) {
        data = cacheRef.current.data;
      } else {
        const parsed = parseClipboardText(text);

        if (parsed.status === "invalid") {
          emit(failure("paste", "parse-failed"));
          return;
        }

        if (parsed.status === "too-large") {
          emit(failure("paste", "too-large"));
          return;
        }

        data = parsed.data;
      }

      if (data.rows.length === 0) {
        emit(failure("paste", "no-data"));
        return;
      }

      const planned = store.planPaste(data);

      if (planned.status !== "ready") {
        emit(
          failure(
            "paste",
            planned.status === "no-data" ||
              planned.status === "no-target" ||
              planned.status === "invalid-target" ||
              planned.status === "not-configured" ||
              planned.status === "editing-active"
              ? planned.status
              : "invalid-plan",
          ),
        );
        return;
      }

      event.preventDefault();

      const dimensions = clipboardDimensions(planned.plan.data);

      void store
        .applyPaste(planned.plan)
        .then((result) => {
          if (result.status === "pasted" || result.status === "unchanged") {
            emit({
              operation: "paste",
              status: "pasted",
              ...dimensions,
              changes: result.status === "pasted" ? result.changes.length : 0,
            });
            return;
          }

          if (result.status === "validation-failed") {
            emit(failure("paste", "validation-failed", result.errors));
            return;
          }

          if (result.status === "commit-failed") {
            emit(failure("paste", "commit-failed", undefined, result.error));
            return;
          }

          emit(failure("paste", result.status));
        })
        .catch((error: unknown) => {
          emit(failure("paste", "commit-failed", undefined, error));
        });
    },
    [emit, store],
  );

  const clipboardProps = useMemo(
    () => ({
      onCopy: handleCopy,
      onCut: handleCut,
      onPaste: handlePaste,
    }),
    [handleCopy, handleCut, handlePaste],
  );

  return { clipboardProps };
}
