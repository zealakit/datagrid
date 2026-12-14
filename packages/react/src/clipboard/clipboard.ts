import { useDataGridCapabilities } from "../state/hooks.js";
import { useCallback, useEffect, useMemo, useRef } from "react";
import type { ClipboardEvent } from "react";
import {
  parseClipboardHtml,
  parseClipboardText,
  serializeClipboardHtml,
} from "@zealakit/datagrid/clipboard";
import type { ClipboardData } from "@zealakit/datagrid/clipboard";
import { emitGridAnnouncement } from "../shared/announcement-events.js";
import { isEditorTarget } from "../shared/editor-target.js";
import { warnOnce } from "../diagnostics/diagnostics.js";
import { getInternal } from "../shared/internal.js";
import type {
  DataGrid,
  DataGridCellAddress,
  DataGridCellChangeError,
  DataGridClipboardFailureReason,
  DataGridClipboardOperationResult,
  DataGridClipboardOptions,
  DataGridClipboardResult,
} from "../types/index.js";

const INTERNAL_CLIPBOARD_MIME = "application/x-zealakit-datagrid";
let nextReactClipboardInstanceId = 0;
let nextReactClipboardSeq = 0;

type CachedClipboard = {
  readonly token: string;
  readonly text: string;
  readonly normalizedText: string;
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
  cells?: readonly DataGridCellAddress<TRowId, TColumnId>[],
): DataGridClipboardOperationResult<TRowId, TColumnId> {
  return {
    operation,
    status: "failed",
    reason,
    ...(errors ? { errors } : {}),
    ...(cells ? { cells } : {}),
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
  const capabilities = useDataGridCapabilities(grid);
  const instanceIdRef = useRef<number | null>(null);
  if (instanceIdRef.current === null) {
    instanceIdRef.current = ++nextReactClipboardInstanceId;
  }
  const cacheRef = useRef<CachedClipboard | null>(null);
  const onResult = options?.onResult;
  const pasteOverflow = options?.pasteOverflow ?? "reject";
  const pasteFill = options?.pasteFill ?? "none";
  const html = options?.formats?.includes("html") === true;
  const emit = useCallback(
    (result: DataGridClipboardOperationResult<TRowId, TColumnId>) => {
      onResult?.(result);

      if (result.status === "failed") {
        emitGridAnnouncement(grid, {
          type: "clipboard",
          operation: result.operation,
          status: "failure",
          reason: result.reason,
        });
      } else {
        emitGridAnnouncement(grid, {
          type: "clipboard",
          operation: result.operation,
          status: "success",
          rows: result.rows,
          columns: result.columns,
          ...("changes" in result ? { changes: result.changes } : {}),
        });
      }
    },
    [grid, onResult],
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

      if (!capabilities.clipboard.copy) {
        emit(failure("copy", "disabled"));
        return;
      }

      const result = store.copySelection();

      if (result.status === "codec-failed") {
        emit(failure("copy", "codec-failed", undefined, result.error, [result.cell]));
        return;
      }

      if (result.status === "too-large") {
        emit(failure("copy", "too-large"));
        return;
      }

      if (result.status !== "copied") {
        emit(failure("copy", result.status === "disabled" ? "disabled" : "no-selection"));
        return;
      }

      const clipboardData = event.clipboardData;

      if (!clipboardData) {
        emit(failure("copy", "unavailable"));
        return;
      }

      const token = `${instanceIdRef.current}:${++nextReactClipboardSeq}`;

      try {
        clipboardData.setData("text/plain", result.text);

        if (html) {
          clipboardData.setData("text/html", serializeClipboardHtml(result.data));
        }

        try {
          clipboardData.setData(INTERNAL_CLIPBOARD_MIME, token);
        } catch {
          // Custom MIME types may be disallowed by restricted clipboard shims.
        }
      } catch {
        emit(failure("copy", "unavailable"));
        return;
      }

      cacheRef.current = {
        token,
        text: result.text,
        normalizedText: result.text.replace(/\r\n/g, "\n"),
        data: result.data,
      };
      event.preventDefault();
      emit({
        operation: "copy",
        status: "copied",
        ...clipboardDimensions(result.data),
      });
    },
    [capabilities, emit, html, store],
  );

  const handleCut = useCallback(
    (event: ClipboardEvent<HTMLElement>) => {
      if (event.defaultPrevented || isEditorTarget(event.target)) {
        return;
      }

      if (!capabilities.clipboard.cut) {
        emit(failure("cut", "disabled"));
        return;
      }

      const planned = store.createCutPlan();

      if (planned.status !== "ready") {
        if (planned.status === "codec-failed") {
          emit(failure("cut", "codec-failed", undefined, planned.error, [planned.cell]));
          return;
        }

        emit(
          planned.status === "not-editable"
            ? failure("cut", "not-editable", undefined, undefined, planned.cells)
            : failure(
                "cut",
                planned.status === "no-selection" ||
                  planned.status === "too-large" ||
                  planned.status === "not-configured" ||
                  planned.status === "editing-active" ||
                  planned.status === "disabled"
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

      const token = `${instanceIdRef.current}:${++nextReactClipboardSeq}`;

      try {
        clipboardData.setData("text/plain", planned.plan.text);

        if (html) {
          clipboardData.setData("text/html", serializeClipboardHtml(planned.plan.data));
        }

        try {
          clipboardData.setData(INTERNAL_CLIPBOARD_MIME, token);
        } catch {
          // Custom MIME types may be disallowed by restricted clipboard shims.
        }
      } catch {
        emit(failure("cut", "unavailable"));
        return;
      }

      cacheRef.current = {
        token,
        text: planned.plan.text,
        normalizedText: planned.plan.text.replace(/\r\n/g, "\n"),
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

          if (result.status === "not-editable") {
            emit(failure("cut", "not-editable", undefined, undefined, result.cells));
            return;
          }

          emit(failure("cut", result.status === "disabled" ? "disabled" : result.status));
        })
        .catch((error: unknown) => {
          emit(failure("cut", "commit-failed", undefined, error));
        });
    },
    [capabilities, emit, html, store],
  );

  const handlePaste = useCallback(
    (event: ClipboardEvent<HTMLElement>) => {
      if (event.defaultPrevented || isEditorTarget(event.target)) {
        return;
      }

      if (!capabilities.clipboard.paste) {
        emit(failure("paste", "disabled"));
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

      let internalToken = "";

      try {
        internalToken = clipboardData.getData(INTERNAL_CLIPBOARD_MIME);
      } catch {
        internalToken = "";
      }

      const normalizedPlain = text.replace(/\r\n/g, "\n");
      const isInternalMatch =
        cacheRef.current !== null &&
        cacheRef.current.normalizedText === normalizedPlain &&
        (internalToken.length === 0 || cacheRef.current.token === internalToken);

      let data: ClipboardData;

      let fromHtml: ClipboardData | null = null;

      if (html && !isInternalMatch) {
        try {
          const markup = clipboardData.getData("text/html");
          const parsedHtml = markup ? parseClipboardHtml(markup) : null;

          fromHtml = parsedHtml?.status === "ok" ? parsedHtml.data : null;
        } catch {
          fromHtml = null;
        }
      }

      if (isInternalMatch && cacheRef.current) {
        data = cacheRef.current.data;
      } else if (fromHtml) {
        data = fromHtml;
      } else {
        const parsed = parseClipboardText(text, { mode: "lenient" });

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

      const planned = store.planPaste(data, undefined, {
        overflow: pasteOverflow,
        fill: pasteFill,
      });

      if (planned.status === "not-configured") {
        warnOnce(
          "paste-without-commit",
          "A paste was attempted but commitCellChanges is missing. Provide it (or onCellsChange on the " +
            "Prebuilt DataGrid), or disable clipboard paste.",
          grid,
        );
      }

      if (planned.status !== "ready") {
        if (planned.status === "codec-failed") {
          emit(failure("paste", "codec-failed", undefined, planned.error, [planned.cell]));
          return;
        }

        emit(
          planned.status === "not-editable"
            ? failure("paste", "not-editable", undefined, undefined, planned.cells)
            : failure(
                "paste",
                planned.status === "no-data" ||
                  planned.status === "too-large" ||
                  planned.status === "no-target" ||
                  planned.status === "invalid-target" ||
                  planned.status === "not-configured" ||
                  planned.status === "editing-active" ||
                  planned.status === "disabled"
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
              ...(planned.plan.clipped ? { clipped: planned.plan.clipped } : {}),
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

          if (result.status === "not-editable") {
            emit(failure("paste", "not-editable", undefined, undefined, result.cells));
            return;
          }

          emit(failure("paste", result.status === "disabled" ? "disabled" : result.status));
        })
        .catch((error: unknown) => {
          emit(failure("paste", "commit-failed", undefined, error));
        });
    },
    [capabilities, emit, grid, html, pasteFill, pasteOverflow, store],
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
