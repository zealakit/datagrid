import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type {
  CSSProperties,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  ReactElement,
} from "react";
import { useDataGridContextMenu } from "@zealakit/datagrid-react";
import type {
  DataGrid,
  DataGridCellAddress,
  DataGridContextMenuAction,
} from "@zealakit/datagrid-react";

type ContextMenuHandler = (event: ReactMouseEvent<HTMLElement>) => void;

const CONTEXT_MENU_LABELS: Record<string, string> = {
  copy: "Copy",
  paste: "Paste",
  cut: "Cut",
  clear: "Clear contents",
  "select-all": "Select all",
  "edit-cell": "Edit cell",
};

function positionContextMenu<TRowId, TColumnId>(state: {
  readonly cell: DataGridCellAddress<TRowId, TColumnId>;
  readonly clientX: number;
  readonly clientY: number;
}): CSSProperties {
  const cellElement = [...document.querySelectorAll<HTMLElement>("[data-data-grid-cell]")].find(
    (element) =>
      element.dataset.rowId === String(state.cell.rowId) &&
      element.dataset.columnId === String(state.cell.columnId),
  );
  const cellRect = cellElement?.getBoundingClientRect();
  const anchorX = state.clientX > 0 ? state.clientX : (cellRect?.left ?? 12);
  const anchorY = state.clientY > 0 ? state.clientY : (cellRect?.bottom ?? 12);
  const menuWidth = 216;
  const menuHeight = Math.min(320, window.innerHeight - 16);

  return {
    left: Math.max(8, Math.min(anchorX, window.innerWidth - menuWidth - 8)),
    top: Math.max(8, Math.min(anchorY, window.innerHeight - menuHeight - 8)),
  };
}

type GridContextMenuProps<TRow, TRowId, TColumnId> = {
  readonly grid: DataGrid<TRow, TRowId, TColumnId>;
  readonly handlerRef: { current: ContextMenuHandler | null };
};

/**
 * App-owned context-menu UI over `useDataGridContextMenu`. The hook owns the
 * menu state, built-in actions, capability checks, and execution; this
 * component only renders the menu at the pointer and restores focus.
 */
export function GridContextMenu<TRow, TRowId, TColumnId>({
  grid,
  handlerRef,
}: GridContextMenuProps<TRow, TRowId, TColumnId>): ReactElement | null {
  const [status, setStatus] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const customActions = useMemo<readonly DataGridContextMenuAction<TRow, TRowId, TColumnId>[]>(
    () => [
      {
        id: "edit-cell",
        label: "Edit cell",
        group: "edit",
        order: 90,
        shortcut: "F2",
        onSelect: ({ grid: instance, state }) => {
          instance.beginEdit(state.cell);
        },
      },
    ],
    [],
  );
  const menu = useDataGridContextMenu(grid, {
    actions: customActions,
    onResult: (result) => {
      if (result.status === "success") {
        setStatus(`${CONTEXT_MENU_LABELS[result.actionId] ?? "Action"} completed.`);
      } else if (result.status === "failed") {
        setStatus(`${CONTEXT_MENU_LABELS[result.actionId] ?? "Action"} failed.`);
      }
    },
  });

  useLayoutEffect(() => {
    handlerRef.current = menu.contextMenuProps.onContextMenu;

    return () => {
      handlerRef.current = null;
    };
  }, [handlerRef, menu.contextMenuProps.onContextMenu]);

  useEffect(() => {
    if (!status) {
      return;
    }

    const timer = window.setTimeout(() => setStatus(null), 2600);

    return () => window.clearTimeout(timer);
  }, [status]);

  useEffect(() => {
    if (!menu.state) {
      return;
    }

    const handlePointerDown = (event: PointerEvent): void => {
      if (event.target instanceof Element && event.target.closest("[data-docs-context-menu]")) {
        return;
      }

      menu.close();
    };
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        menu.close();
      }
    };
    const restoreFocusIfMenuOwnsIt = (): void => {
      menu.close({ restoreFocus: menuRef.current?.contains(document.activeElement) === true });
    };
    const handleResize = (): void => {
      restoreFocusIfMenuOwnsIt();
    };
    const handleScroll = (event: Event): void => {
      if (event.target instanceof Element && event.target.closest("[data-docs-context-menu]")) {
        return;
      }

      restoreFocusIfMenuOwnsIt();
    };

    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("resize", handleResize);
    window.addEventListener("scroll", handleScroll, true);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [menu.close, menu.state]);

  useLayoutEffect(() => {
    if (!menu.state) {
      return;
    }

    menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')?.focus();
  }, [menu.state]);

  const state = menu.state;
  const position = state ? positionContextMenu(state) : null;

  if (!state || !position || typeof document === "undefined") {
    if (!status || typeof document === "undefined") {
      return null;
    }

    return createPortal(
      <p className="full-grid-menu-status" role="status">
        {status}
      </p>,
      document.body,
    );
  }

  const handleMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>): void => {
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ??
        [],
    );
    const current = items.indexOf(document.activeElement as HTMLButtonElement);

    if (event.key === "ArrowDown") {
      event.preventDefault();
      items[(current + 1) % items.length]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      items[(current - 1 + items.length) % items.length]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      items[items.length - 1]?.focus();
    } else if (event.key === "Tab") {
      event.preventDefault();
      menu.close();
    }
  };

  return (
    <>
      {createPortal(
        <div
          ref={menuRef}
          className="full-grid-menu"
          data-docs-context-menu=""
          role="menu"
          aria-label="Cell actions"
          style={position}
          onKeyDown={handleMenuKeyDown}
        >
          {menu.actions.map((action, index) => {
            const previous = menu.actions[index - 1];
            const showSeparator = previous !== undefined && previous.group !== action.group;

            return (
              <Fragment key={action.id}>
                {showSeparator ? <hr className="full-grid-menu__separator" /> : null}
                <button
                  type="button"
                  role="menuitem"
                  className="full-grid-menu__item"
                  disabled={action.disabled}
                  onClick={() => void menu.execute(action.id)}
                >
                  <span>{action.label}</span>
                  {action.shortcut ? (
                    <span className="full-grid-menu__shortcut" aria-hidden="true">
                      {action.shortcut}
                    </span>
                  ) : null}
                </button>
              </Fragment>
            );
          })}
        </div>,
        document.body,
      )}
      {status
        ? createPortal(
            <p className="full-grid-menu-status" role="status">
              {status}
            </p>,
            document.body,
          )
        : null}
    </>
  );
}

export type { ContextMenuHandler };
