/**
 * Adapter-owned cell identity. It intentionally mirrors the Core shape so the
 * public declaration does not import the private Core package.
 */
export type DataGridCellAddress<TRowId, TColumnId> = {
  readonly rowId: TRowId;
  readonly columnId: TColumnId;
};

export type DataGridCellValue = unknown;

/**
 * Optional per-column conversion between values and TSV text. Serialization is
 * used for copy/cut text; parsing is used for pasted text before validation.
 */
export type DataGridClipboardCodec = {
  readonly serialize?: (value: DataGridCellValue) => string;
  readonly parse?: (text: string) => DataGridCellValue;
  /** Overrides the grid's `formulaGuard` for this column's copied text. */
  readonly formulaGuard?: DataGridFormulaGuard;
};

/**
 * Spreadsheet formula-injection guard for copied text: `off`, `prefix-quote` (prefix `'` to text
 * starting with `=`, `+`, `-`, `@`, tab or CR) or `strip`. Numbers are never guarded and typed
 * values are untouched, so internal copy and paste keep them.
 */
export type DataGridFormulaGuard = "off" | "prefix-quote" | "strip";

export type DataGridEditingSessionId = string & {
  readonly __brand: "EditingSessionId";
};

export type DataGridEditingStatus = "editing" | "validating" | "committing";

export type DataGridEditError = {
  readonly phase: "validation" | "commit";
  readonly cause: unknown;
};

export type DataGridEditingSession<TRowId, TColumnId> = {
  readonly id: DataGridEditingSessionId;
  readonly cell: DataGridCellAddress<TRowId, TColumnId>;
  readonly initialValue: DataGridCellValue;
  readonly draftValue: DataGridCellValue;
  readonly revision: number;
  readonly status: DataGridEditingStatus;
  readonly error: DataGridEditError | null;
};

export type DataGridEditContext<TRow, TRowId, TColumnId> = {
  readonly sessionId: DataGridEditingSessionId;
  readonly cell: DataGridCellAddress<TRowId, TColumnId>;
  readonly row: TRow;
  readonly column: DataGridColumn<TRow, TRowId, TColumnId>;
  readonly previousValue: DataGridCellValue;
  readonly value: DataGridCellValue;
  /**
   * Aborts when the draft is superseded, the session ends or the grid is disposed. Pass it to
   * `fetch` to cancel network validation.
   */
  readonly signal: AbortSignal;
};

/** Passed to paste validators and batch commit handlers so apps can cancel in-flight work. */
export type DataGridOperationContext = {
  /**
   * Aborts on dispose; for paste validation it also aborts when the data changed under the pending
   * paste.
   */
  readonly signal: AbortSignal;
};

export type DataGridEditValidationResult =
  | { readonly valid: true }
  | { readonly valid: false; readonly error: unknown };

export type DataGridValidator<TRow, TRowId, TColumnId> = (
  context: DataGridEditContext<TRow, TRowId, TColumnId>,
) => DataGridEditValidationResult | Promise<DataGridEditValidationResult>;

export type DataGridCommitHandler<TRow, TRowId, TColumnId> = (
  context: DataGridEditContext<TRow, TRowId, TColumnId>,
) => void | Promise<void>;

export type DataGridCellChange<TRow, TRowId, TColumnId> = {
  readonly cell: DataGridCellAddress<TRowId, TColumnId>;
  readonly row: TRow;
  readonly column: DataGridColumn<TRow, TRowId, TColumnId>;
  readonly previousValue: DataGridCellValue;
  readonly value: DataGridCellValue;
};

export type DataGridCellChangeError<TRowId, TColumnId> = {
  readonly cell: DataGridCellAddress<TRowId, TColumnId>;
  readonly error: unknown;
};

export type DataGridCellChangeValidator<TRow, TRowId, TColumnId> = (
  change: DataGridCellChange<TRow, TRowId, TColumnId>,
  context: DataGridOperationContext,
) => DataGridEditValidationResult | Promise<DataGridEditValidationResult>;

export type DataGridCellChangeCommitHandler<TRow, TRowId, TColumnId> = (
  changes: readonly DataGridCellChange<TRow, TRowId, TColumnId>[],
  context: DataGridOperationContext,
) => void | Promise<void>;

export type DataGridEditChange<TRowId, TColumnId> = {
  readonly type: "edit-committed";
  readonly sessionId: DataGridEditingSessionId;
  readonly cell: DataGridCellAddress<TRowId, TColumnId>;
  readonly previousValue: DataGridCellValue;
  readonly value: DataGridCellValue;
};

export type DataGridBeginEditOptions = {
  readonly initialDraftValue?: DataGridCellValue;
};

export type DataGridStartEditingResult<TRowId, TColumnId> =
  | {
      readonly status: "started";
      readonly session: DataGridEditingSession<TRowId, TColumnId>;
    }
  | {
      readonly status: "session-active";
      readonly session: DataGridEditingSession<TRowId, TColumnId>;
    }
  | {
      readonly status: "invalid-cell";
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    }
  | {
      readonly status: "not-editable";
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    };

export type DataGridUpdateDraftResult<TRowId, TColumnId> =
  | {
      readonly status: "updated";
      readonly session: DataGridEditingSession<TRowId, TColumnId>;
    }
  | {
      readonly status: "unchanged";
      readonly session: DataGridEditingSession<TRowId, TColumnId>;
    }
  | {
      readonly status: "invalid-session";
      readonly sessionId: DataGridEditingSessionId;
    }
  | {
      readonly status: "commit-in-progress";
      readonly session: DataGridEditingSession<TRowId, TColumnId>;
    }
  | {
      readonly status: "not-editable";
      readonly session: DataGridEditingSession<TRowId, TColumnId>;
    };

export type DataGridCommitResult<TRowId, TColumnId> =
  | {
      readonly status: "committed";
      readonly change: DataGridEditChange<TRowId, TColumnId>;
    }
  | {
      readonly status: "unchanged";
      readonly sessionId: DataGridEditingSessionId;
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    }
  | {
      readonly status: "validation-failed";
      readonly sessionId: DataGridEditingSessionId;
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
      readonly error: unknown;
    }
  | {
      readonly status: "commit-failed";
      readonly sessionId: DataGridEditingSessionId;
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
      readonly error: unknown;
    }
  | {
      readonly status: "invalid-session";
      readonly sessionId: DataGridEditingSessionId;
    }
  | {
      readonly status: "superseded";
      readonly sessionId: DataGridEditingSessionId;
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    }
  | {
      readonly status: "commit-in-progress";
      readonly sessionId: DataGridEditingSessionId;
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
      readonly sessionStatus: "validating" | "committing";
    }
  | {
      readonly status: "not-editable";
      readonly sessionId: DataGridEditingSessionId;
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    };

export type DataGridCancelResult<TRowId, TColumnId> =
  | {
      readonly status: "cancelled";
      readonly sessionId: DataGridEditingSessionId;
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    }
  | {
      readonly status: "invalid-session";
      readonly sessionId: DataGridEditingSessionId;
    }
  | {
      readonly status: "commit-in-progress";
      readonly sessionId: DataGridEditingSessionId;
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    };

export type DataGridEditorA11y = {
  /**
   * Spread onto the editor's primary input.
   */
  readonly editorProps: {
    readonly "aria-invalid": boolean;
    readonly "aria-busy"?: true;
    readonly "aria-describedby"?: string;
  };
  /**
   * Spread onto the editor-owned validation/error message element. Null when
   * there is no error to announce.
   */
  readonly errorProps: {
    readonly id: string;
    readonly role: "alert";
  } | null;
};

/**
 * Props supplied to a custom React editor. The adapter never renders a
 * built-in editor; the application provides one per column.
 */
export type DataGridEditorProps<TRow, TRowId, TColumnId> = {
  /** Current draft value, owned by the Core editing session. */
  readonly value: DataGridCellValue;
  /** Value at the start of the session; useful for reset UI. */
  readonly initialValue: DataGridCellValue;
  readonly session: DataGridEditingSession<TRowId, TColumnId>;
  readonly row: TRow;
  readonly column: DataGridColumn<TRow, TRowId, TColumnId>;
  readonly error: DataGridEditError | null;
  readonly a11y: DataGridEditorA11y;
  /**
   * Sends a draft update to the Core session. Editors may keep temporary local
   * input state, but this is the single source of truth for the draft.
   */
  readonly setValue: (value: DataGridCellValue) => void;
  /**
   * Commits through the Core lifecycle. Resolves with the discriminated result
   * after the attempt; validation errors are also available through
   * `error`/`session`.
   */
  readonly commit: () => Promise<DataGridCommitResult<TRowId, TColumnId> | undefined>;
  /**
   * Ctrl/Cmd+Enter: ends the session and writes the draft to every cell of the range the edit
   * started in, as one validated write and one history operation. Falls back to the single cell
   * when there was no range.
   */
  readonly commitToRange?: () => Promise<unknown>;
  /**
   * Cancels the Core session. Resolves with the discriminated result when a
   * session was active.
   */
  readonly cancel: () => DataGridCancelResult<TRowId, TColumnId> | undefined;
  /**
   * Registers the element that should receive browser focus. Editors should
   * call this for their primary input on mount and when focus moves into an
   * internally managed popover. Passing `null` is a no-op; the adapter focuses the
   * element when it is supplied and does not retain a stale target.
   */
  readonly registerFocusTarget: (element: HTMLElement | null) => void;
};

/**
 * An editor component of the adapter's framework. React function and class components satisfy this
 * shape; each adapter renders it with its own mechanism.
 */
export type DataGridEditorComponent<TRow, TRowId, TColumnId> =
  | ((props: DataGridEditorProps<TRow, TRowId, TColumnId>) => unknown)
  | (new (props: DataGridEditorProps<TRow, TRowId, TColumnId>) => unknown);

import type { CellHorizontalAlign, CellVerticalAlign } from "@zealakit/datagrid/cell-alignment";
import type {
  DataGridAggregateFn,
  DataGridAggregateName,
  DataGridColumnFilterOptions,
  DataGridColumnGroupOptions,
  DataGridColumnSortOptions,
} from "./row-model.js";

export type DataGridColumn<TRow, TRowId, TColumnId> = {
  readonly id: TColumnId;
  readonly getValue: (row: TRow) => DataGridCellValue;
  /**
   * Optional React editor component mounted only in the active editing cell.
   * This is the preferred column editor property.
   */
  readonly component?: DataGridEditorComponent<TRow, TRowId, TColumnId>;
  /** Minimum width in pixels for this column. */
  readonly minWidth?: number;
  /** Maximum width in pixels for this column. */
  readonly maxWidth?: number;
  /** Optional typed clipboard conversion for this column. */
  readonly clipboardCodec?: DataGridClipboardCodec;
  /** Sorting options; read only when the sorting module is installed. */
  readonly sort?: DataGridColumnSortOptions<TRow>;
  /** Filtering options; read only when the filtering module is installed. */
  readonly filter?: DataGridColumnFilterOptions<TRow>;
  /** Allow hiding this column through the column layout module. Defaults to `true`. */
  readonly hideable?: boolean;
  /** Allow moving this column through the column layout module. Defaults to `true`. */
  readonly reorderable?: boolean;
  /** Share of the remaining width; needs `grid.setContainerWidth` (Prebuilt measures it). */
  readonly flex?: number;
  /** Aggregate shown on group headers and the footer (needs the grouping module). */
  readonly aggregate?: DataGridAggregateName | DataGridAggregateFn<TRow>;
  /** Grouping options (needs the grouping module). */
  readonly group?: DataGridColumnGroupOptions<TRow>;
  /** Default horizontal alignment for cells in this column. */
  readonly align?: CellHorizontalAlign;
  /** Default vertical alignment for cells in this column. */
  readonly verticalAlign?: CellVerticalAlign;
};

/**
 * Why the adapter wants a cell focused. Applications can use this to choose a
 * scroll policy without coupling the adapter to a virtualization library.
 */
export type DataGridFocusReason = "navigation" | "restore";

export type DataGridScrollToCellContext<TRowId, TColumnId> = {
  readonly cell: DataGridCellAddress<TRowId, TColumnId>;
  readonly reason: DataGridFocusReason;
};

export type DataGridScrollToCell<TRowId, TColumnId> = (
  context: DataGridScrollToCellContext<TRowId, TColumnId>,
) => void | Promise<void>;

/**
 * Optional virtualization integration. The adapter never measures rows,
 * columns, or the scroll container. It asks the application to make an
 * unmounted target available and waits for that target to register.
 */
export type DataGridVirtualizationOptions<TRowId, TColumnId> = {
  readonly scrollToCell?: DataGridScrollToCell<TRowId, TColumnId>;
  /**
   * Maximum time to wait for an unmounted target to register before giving up.
   * Defaults to 1000ms. The active cell state is never rolled back on timeout.
   */
  readonly focusTimeoutMs?: number;
};
