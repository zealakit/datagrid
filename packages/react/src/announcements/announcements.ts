import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cellAddressesEqual } from "@zealakit/datagrid-core/foundation";
import { subscribeGridAnnouncements } from "../shared/announcement-events.js";
import type {
  DataGrid,
  DataGridAnnouncementEvent,
  DataGridAnnouncementsOptions,
  DataGridAnnouncementsResult,
  DataGridCellAddress,
} from "../types/index.js";

const DEFAULT_CLEAR_DELAY_MS = 1000;
const DEFAULT_RANGE_DELAY_MS = 150;

function formatReason(reason: string | undefined): string {
  return reason ? reason.replaceAll("-", " ") : "unknown";
}

function pluralize(count: number, singular: string): string {
  return count === 1 ? singular : `${singular}s`;
}

function defaultAnnouncement<TRowId, TColumnId>(
  event: DataGridAnnouncementEvent<TRowId, TColumnId>,
): string {
  switch (event.type) {
    case "active-cell":
      return `Row ${String(event.cell.rowId)}, column ${String(event.cell.columnId)}`;
    case "range":
      if (!event.range) {
        return "Range cleared";
      }

      return `Range row ${String(event.range.rowStart)} to ${String(
        event.range.rowEnd,
      )}, column ${String(event.range.columnStart)} to ${String(event.range.columnEnd)}`;
    case "edit-start":
      return `Editing row ${String(event.cell.rowId)}, column ${String(event.cell.columnId)}`;
    case "edit-end":
      return "Editing finished";
    case "edit-validation-failed":
      return `Validation failed: ${String(event.error)}`;
    case "clipboard": {
      if (event.status === "failure") {
        const operation = event.operation.charAt(0).toUpperCase() + event.operation.slice(1);

        return `${operation} failed: ${formatReason(event.reason)}`;
      }

      const dimensions =
        event.rows !== undefined && event.columns !== undefined
          ? ` ${event.rows} ${pluralize(event.rows, "row")} by ${event.columns} ${pluralize(
              event.columns,
              "column",
            )}`
          : "";

      switch (event.operation) {
        case "copy":
          return `Copied${dimensions}`;
        case "cut":
          return `Cut${dimensions}`;
        case "paste":
          return `Pasted${dimensions}`;
        default:
          return "Clipboard updated";
      }
    }
    case "clear":
      if (event.status === "failure") {
        return `Clear failed: ${formatReason(event.reason)}`;
      }

      if (event.status === "unchanged") {
        return "Nothing to clear";
      }

      return `Cleared ${event.cells ?? 0} ${pluralize(event.cells ?? 0, "cell")}`;
    case "history":
      return event.action === "undo" ? "Undo" : "Redo";
  }
}

function sameIdentifier(left: unknown, right: unknown): boolean {
  return (
    left === right ||
    (typeof left === "number" &&
      typeof right === "number" &&
      Number.isNaN(left) &&
      Number.isNaN(right))
  );
}

function sameRange<TRowId, TColumnId>(
  left: {
    readonly anchor: DataGridCellAddress<TRowId, TColumnId>;
    readonly focus: DataGridCellAddress<TRowId, TColumnId>;
  } | null,
  right: {
    readonly anchor: DataGridCellAddress<TRowId, TColumnId>;
    readonly focus: DataGridCellAddress<TRowId, TColumnId>;
  } | null,
): boolean {
  if (left === right) {
    return true;
  }

  if (!left || !right) {
    return false;
  }

  return (
    cellAddressesEqual(left.anchor, right.anchor) && cellAddressesEqual(left.focus, right.focus)
  );
}

function sameResolvedRange<TRowId, TColumnId>(
  left: {
    readonly anchor: DataGridCellAddress<TRowId, TColumnId>;
    readonly focus: DataGridCellAddress<TRowId, TColumnId>;
    readonly rowStart: TRowId;
    readonly rowEnd: TRowId;
    readonly columnStart: TColumnId;
    readonly columnEnd: TColumnId;
  } | null,
  right: {
    readonly anchor: DataGridCellAddress<TRowId, TColumnId>;
    readonly focus: DataGridCellAddress<TRowId, TColumnId>;
    readonly rowStart: TRowId;
    readonly rowEnd: TRowId;
    readonly columnStart: TColumnId;
    readonly columnEnd: TColumnId;
  } | null,
): boolean {
  if (left === right) {
    return true;
  }

  if (!left || !right) {
    return false;
  }

  return (
    cellAddressesEqual(left.anchor, right.anchor) &&
    cellAddressesEqual(left.focus, right.focus) &&
    sameIdentifier(left.rowStart, right.rowStart) &&
    sameIdentifier(left.rowEnd, right.rowEnd) &&
    sameIdentifier(left.columnStart, right.columnStart) &&
    sameIdentifier(left.columnEnd, right.columnEnd)
  );
}

export function useDataGridAnnouncements<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  options: DataGridAnnouncementsOptions<TRowId, TColumnId> = {},
): DataGridAnnouncementsResult {
  const [message, setMessage] = useState<string | null>(null);
  const messageRef = useRef<string | null>(null);
  const clearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rangeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const clearTimer = useCallback(() => {
    if (clearTimerRef.current !== null) {
      clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }
  }, []);

  const clearMessage = useCallback(() => {
    messageRef.current = null;
    setMessage(null);
  }, []);

  const announce = useCallback(
    (text: string) => {
      const current = optionsRef.current;

      if (current.enabled === false || text.length === 0 || messageRef.current === text) {
        return;
      }

      messageRef.current = text;
      setMessage(text);
      clearTimer();

      const delay =
        typeof current.clearDelayMs === "number" && current.clearDelayMs >= 0
          ? current.clearDelayMs
          : DEFAULT_CLEAR_DELAY_MS;

      clearTimerRef.current = setTimeout(() => {
        clearTimerRef.current = null;
        clearMessage();
      }, delay);
    },
    [clearMessage, clearTimer],
  );

  const cancelPendingRange = useCallback(() => {
    if (rangeTimerRef.current !== null) {
      clearTimeout(rangeTimerRef.current);
      rangeTimerRef.current = null;
    }
  }, []);

  const announceEvent = useCallback(
    (event: DataGridAnnouncementEvent<TRowId, TColumnId>) => {
      const current = optionsRef.current;

      if (current.enabled === false) {
        return;
      }

      let text: string | null | undefined;

      try {
        text = current.format ? current.format(event) : defaultAnnouncement(event);
      } catch {
        text = defaultAnnouncement(event);
      }

      if (text) {
        announce(text);
      }
    },
    [announce],
  );

  const scheduleRange = useCallback(
    (event: DataGridAnnouncementEvent<TRowId, TColumnId>) => {
      cancelPendingRange();
      const delay =
        typeof optionsRef.current.rangeDelayMs === "number" && optionsRef.current.rangeDelayMs >= 0
          ? optionsRef.current.rangeDelayMs
          : DEFAULT_RANGE_DELAY_MS;

      rangeTimerRef.current = setTimeout(() => {
        rangeTimerRef.current = null;
        announceEvent(event);
      }, delay);
    },
    [announceEvent, cancelPendingRange],
  );

  useEffect(() => {
    let previousState = grid.getState();
    let previousRange = grid.getRange();

    const unsubscribeState = grid.subscribe(() => {
      const nextState = grid.getState();
      const previousEditing = previousState.editing;
      const nextEditing = nextState.editing;

      if (previousEditing !== nextEditing) {
        cancelPendingRange();

        if (!previousEditing && nextEditing) {
          announceEvent({ type: "edit-start", cell: nextEditing.cell });
        } else if (previousEditing && !nextEditing) {
          announceEvent({ type: "edit-end", cell: previousEditing.cell });
        }
      }

      if (
        nextEditing?.error &&
        nextEditing.error !== previousEditing?.error &&
        nextEditing.error.phase === "validation"
      ) {
        cancelPendingRange();
        announceEvent({
          type: "edit-validation-failed",
          cell: nextEditing.cell,
          error: nextEditing.error.cause,
        });
      }

      if (previousEditing !== nextEditing || nextEditing?.error !== previousEditing?.error) {
        previousState = nextState;
        previousRange = grid.getRange();
        return;
      }

      const nextRange = grid.getRange();
      const rangeChanged =
        !sameResolvedRange(previousRange, nextRange) ||
        !sameRange(previousState.range, nextState.range);

      if (rangeChanged) {
        scheduleRange({
          type: "range",
          range: nextRange,
          previousRange,
        });
      } else if (!cellAddressesEqual(previousState.activeCell, nextState.activeCell)) {
        cancelPendingRange();

        if (nextState.activeCell) {
          announceEvent({
            type: "active-cell",
            cell: nextState.activeCell,
            previousCell: previousState.activeCell,
          });
        }
      }

      previousState = nextState;
      previousRange = nextRange;
    });

    const unsubscribeEvents = subscribeGridAnnouncements(grid, (event) => {
      cancelPendingRange();
      announceEvent(event as DataGridAnnouncementEvent<TRowId, TColumnId>);
    });

    return () => {
      unsubscribeState();
      unsubscribeEvents();
      cancelPendingRange();
      clearTimer();
    };
  }, [announceEvent, cancelPendingRange, clearTimer, grid, scheduleRange]);

  const regionProps = useMemo(
    () => ({
      role: "status" as const,
      "aria-live": options.politeness ?? ("polite" as const),
      "aria-atomic": true as const,
    }),
    [options.politeness],
  );

  return useMemo(() => ({ regionProps, message, announce }), [announce, message, regionProps]);
}
