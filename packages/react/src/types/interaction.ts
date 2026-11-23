import type { KeyboardEventHandler, MouseEventHandler, ReactNode } from "react";
import type {
  DataGridContextMenuAction,
  DataGridContextMenuActionResult,
  DataGridContextMenuCloseOptions,
  DataGridContextMenuOptions,
  DataGridContextMenuState,
} from "./context-menu.js";

/**
 * What happens to the active edit session when the user clicks outside the
 * editor. `"none"` leaves the session untouched; commit/cancel are explicit
 * policies. Scroll and unmount never dismiss a session.
 */
export type DataGridEditDismissAction = "none" | "commit" | "cancel";

export type DataGridEditDismissOptions = {
  readonly outsideClick?: DataGridEditDismissAction;
  readonly cellClick?: DataGridEditDismissAction;
  /**
   * Return true for app-owned portals/controls that must not dismiss the
   * session. The adapter already exempts elements marked with
   * `data-datagrid-editor`; page-level form controls are not exempt.
   */
  readonly isExempt?: (target: Element) => boolean;
};

/**
 * Opt-in Prebuilt editing interaction policy. Business validation and writing
 * remain application-owned; these settings only decide when editing starts and
 * how an active session is dismissed.
 */
export type DataGridEditingBehavior = {
  readonly startOnDoubleClick?: boolean;
  readonly dismiss?: DataGridEditDismissOptions;
};

export type DataGridEditInteractionHandlers = {
  readonly onDoubleClick: MouseEventHandler<HTMLElement>;
};

export type DataGridEditorKeyboardOptions = {
  readonly commit: () => void | Promise<void>;
  readonly cancel: () => void;
  /** Ctrl/Cmd+Enter writes the draft to the whole range; defaults to `commit`. */
  readonly commitToRange?: () => void | Promise<void>;
  /** Runs before the shared Enter/Escape/Tab policy; call preventDefault to opt out. */
  readonly onKeyDown?: KeyboardEventHandler<HTMLElement>;
};

export type DataGridContextMenuItemProps = {
  readonly role: "menuitem";
  readonly disabled: boolean;
  readonly tabIndex: -1;
  readonly onClick: () => void;
};

export type DataGridContextMenuRenderProps<TRow, TRowId, TColumnId> = {
  readonly state: DataGridContextMenuState<TRowId, TColumnId>;
  readonly items: readonly DataGridContextMenuAction<TRow, TRowId, TColumnId>[];
  readonly close: (options?: DataGridContextMenuCloseOptions) => void;
  readonly execute: (actionId: string) => Promise<DataGridContextMenuActionResult>;
  readonly getItemProps: (
    action: DataGridContextMenuAction<TRow, TRowId, TColumnId>,
  ) => DataGridContextMenuItemProps;
};

/**
 * Opt-in Prebuilt context-menu composition. The adapter keeps positioning,
 * focus, keyboard, outside-click, capability checks, and built-in actions; the
 * application keeps the visual menu UI through `render`.
 */
export type DataGridContextMenuConfig<TRow, TRowId, TColumnId> = Pick<
  DataGridContextMenuOptions<TRow, TRowId, TColumnId>,
  "enabled" | "actions" | "labels" | "shouldOpen" | "onOpen" | "onClose" | "onResult"
> & {
  /** Accessible name for the menu surface. Defaults to "Cell actions". */
  readonly label?: string;
  readonly render: (props: DataGridContextMenuRenderProps<TRow, TRowId, TColumnId>) => ReactNode;
};
