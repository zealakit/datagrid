import type { KeyboardEventHandler, MouseEvent as ReactMouseEvent, MouseEventHandler } from "react";
import type { DataGridCellAddress } from "@zealakit/datagrid-dom/types/index";
import type { DataGrid } from "@zealakit/datagrid-dom/types/index";

export type DataGridContextMenuState<TRowId, TColumnId> = {
  readonly cell: DataGridCellAddress<TRowId, TColumnId>;
  readonly clientX: number;
  readonly clientY: number;
};

export type DataGridContextMenuCloseOptions = {
  readonly restoreFocus?: boolean;
};

export type DataGridContextMenuActionContext<TRow, TRowId, TColumnId> = {
  readonly grid: DataGrid<TRow, TRowId, TColumnId>;
  readonly state: DataGridContextMenuState<TRowId, TColumnId>;
  readonly close: (options?: DataGridContextMenuCloseOptions) => void;
};

/**
 * A menu action is presentation-agnostic. The adapter owns invocation and
 * availability metadata; consumers own rendering and styling.
 */
export type DataGridContextMenuAction<TRow, TRowId, TColumnId> = {
  readonly id: string;
  readonly label: string;
  readonly group?: string;
  readonly order?: number;
  readonly disabled?: boolean;
  readonly hidden?: boolean;
  readonly shortcut?: string;
  readonly onSelect: (
    context: DataGridContextMenuActionContext<TRow, TRowId, TColumnId>,
  ) => void | Promise<void>;
};

export type DataGridContextMenuActionResult =
  | { readonly status: "success"; readonly actionId: string }
  | { readonly status: "failed"; readonly actionId: string; readonly error: unknown }
  | {
      readonly status: "unavailable";
      readonly actionId: string;
      readonly reason: "closed" | "disabled" | "unknown" | "busy";
    };

export type DataGridContextMenuOptions<TRow, TRowId, TColumnId> = {
  readonly enabled?: boolean;
  /**
   * Replaces the built-in action labels (the hook ships English defaults; Prebuilt passes its
   * localized messages here).
   */
  readonly labels?: Partial<Record<"copy" | "paste" | "cut" | "clear" | "select-all", string>>;
  /**
   * Additional actions. Built-in IDs are reserved; duplicate custom IDs are
   * ignored deterministically. The array is reactive: add or remove actions by
   * changing it.
   */
  readonly actions?: readonly DataGridContextMenuAction<TRow, TRowId, TColumnId>[];
  /** Return false to leave a target's native context menu untouched. */
  readonly shouldOpen?: (context: {
    readonly event: ReactMouseEvent<HTMLElement>;
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
  }) => boolean;
  readonly onOpen?: (state: DataGridContextMenuState<TRowId, TColumnId>) => void;
  readonly onClose?: (state: DataGridContextMenuState<TRowId, TColumnId>) => void;
  readonly onResult?: (result: DataGridContextMenuActionResult) => void;
};

export type DataGridContextMenuProps = {
  readonly onContextMenu: MouseEventHandler<HTMLElement>;
  /** Opens the menu for the focused cell with Shift+F10 or the ContextMenu key. */
  readonly onKeyDown?: KeyboardEventHandler<HTMLElement>;
};

export type DataGridContextMenuResult<TRow, TRowId, TColumnId> = {
  readonly state: DataGridContextMenuState<TRowId, TColumnId> | null;
  readonly actions: readonly DataGridContextMenuAction<TRow, TRowId, TColumnId>[];
  readonly contextMenuProps: DataGridContextMenuProps;
  readonly close: (options?: DataGridContextMenuCloseOptions) => void;
  readonly execute: (actionId: string) => Promise<DataGridContextMenuActionResult>;
};
