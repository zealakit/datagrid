import { useDataGridMessages } from "../messages/resolve.js";
import { useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { createLayer } from "@zealakit/ui-engine";
import { resolvePortalTarget } from "@zealakit/ui-engine/floating";
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, ReactElement } from "react";
import type {
  DataGridContextMenuAction,
  DataGridContextMenuConfig,
  DataGridContextMenuResult,
  DataGridContextMenuItemProps,
  DataGridContextMenuState,
} from "../../../types/index.js";

type PrebuiltContextMenuProps<TRow, TRowId, TColumnId> = {
  readonly config: DataGridContextMenuConfig<TRow, TRowId, TColumnId>;
  readonly menu: DataGridContextMenuResult<TRow, TRowId, TColumnId>;
};

function findCellElement<TRowId, TColumnId>(
  state: DataGridContextMenuState<TRowId, TColumnId>,
): HTMLElement | null {
  return (
    [...document.querySelectorAll<HTMLElement>("[data-data-grid-cell]")].find(
      (element) =>
        element.dataset.rowId === String(state.cell.rowId) &&
        element.dataset.columnId === String(state.cell.columnId),
    ) ?? null
  );
}

function positionMenu<TRowId, TColumnId>(
  state: DataGridContextMenuState<TRowId, TColumnId>,
  cellElement: HTMLElement | null,
): CSSProperties {
  const cellRect = cellElement?.getBoundingClientRect();
  const anchorX = state.clientX > 0 ? state.clientX : (cellRect?.left ?? 12);
  const anchorY = state.clientY > 0 ? state.clientY : (cellRect?.bottom ?? 12);
  const menuWidth = 216;
  const menuHeight = Math.min(320, window.innerHeight - 16);

  return {
    position: "fixed",
    zIndex: 1000,
    left: Math.max(8, Math.min(anchorX, window.innerWidth - menuWidth - 8)),
    top: Math.max(8, Math.min(anchorY, window.innerHeight - menuHeight - 8)),
  };
}

/**
 * Internal Prebuilt context-menu surface. It owns positioning, focus, keyboard
 * navigation, and outside dismissal. The application owns the rendered menu
 * content through `config.render`.
 */
export function PrebuiltContextMenu<TRow, TRowId, TColumnId>({
  config,
  menu,
}: PrebuiltContextMenuProps<TRow, TRowId, TColumnId>): ReactElement | null {
  const messages = useDataGridMessages();
  const surfaceRef = useRef<HTMLDivElement>(null);
  const state = menu.state;

  const closeMenu = menu.close;

  useEffect(() => {
    if (!state) {
      return;
    }

    const restoreFocusIfMenuOwnsIt = (): void => {
      closeMenu({ restoreFocus: surfaceRef.current?.contains(document.activeElement) === true });
    };
    // Escape and outside press come from the engine's layer order.
    const layer = createLayer({
      element: () => surfaceRef.current,
      dismiss: { escapeKey: true, outsidePress: true },
      onDismiss: (reason) => closeMenu(reason === "escape-key" ? {} : { restoreFocus: false }),
    });
    // A right press is not an outside press to the engine; the menu still closes on one.
    const handleContextMenu = (event: MouseEvent): void => {
      if (!(event.target instanceof Node) || !surfaceRef.current?.contains(event.target)) {
        closeMenu({ restoreFocus: false });
      }
    };
    const handleResize = (): void => {
      restoreFocusIfMenuOwnsIt();
    };
    // Capture-phase scroll covers scrollbar drag and programmatic scroll; wheel
    // alone misses those paths.
    const handleScroll = (event: Event): void => {
      if (event.target instanceof Element && event.target.closest("[data-datagrid-context-menu]")) {
        return;
      }

      restoreFocusIfMenuOwnsIt();
    };

    document.addEventListener("contextmenu", handleContextMenu, true);
    document.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", handleResize);

    return () => {
      layer.release();
      document.removeEventListener("contextmenu", handleContextMenu, true);
      document.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", handleResize);
    };
  }, [closeMenu, state]);

  useLayoutEffect(() => {
    if (!state) {
      return;
    }

    surfaceRef.current
      ?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')
      ?.focus({ preventScroll: true });
  }, [state]);

  if (!state || typeof document === "undefined") {
    return null;
  }

  const getItemProps = (
    action: DataGridContextMenuAction<TRow, TRowId, TColumnId>,
  ): DataGridContextMenuItemProps => ({
    role: "menuitem",
    disabled: action.disabled === true,
    tabIndex: -1,
    onClick: () => {
      void menu.execute(action.id);
    },
  });

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>): void => {
    const items = Array.from(
      surfaceRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ??
        [],
    );
    const current = items.indexOf(document.activeElement as HTMLButtonElement);

    if (event.key === "ArrowDown") {
      event.preventDefault();
      items[(current + 1) % items.length]?.focus({ preventScroll: true });
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      items[(current - 1 + items.length) % items.length]?.focus({ preventScroll: true });
    } else if (event.key === "Home") {
      event.preventDefault();
      items[0]?.focus({ preventScroll: true });
    } else if (event.key === "End") {
      event.preventDefault();
      items[items.length - 1]?.focus({ preventScroll: true });
    } else if (event.key === "Tab") {
      event.preventDefault();
      menu.close();
    }
  };

  const cellElement = findCellElement(state);
  const portalTarget = (cellElement ? resolvePortalTarget(cellElement) : null) ?? document.body;

  return createPortal(
    // oxlint-disable-next-line jsx-a11y/interactive-supports-focus -- the menu items take focus, not the surface
    <div
      ref={surfaceRef}
      className="data-grid-context-menu"
      data-datagrid-context-menu=""
      role="menu"
      aria-label={config.label ?? messages.cellActions}
      style={positionMenu(state, cellElement)}
      onKeyDown={handleKeyDown}
    >
      {config.render({
        state,
        items: menu.actions,
        close: menu.close,
        execute: menu.execute,
        getItemProps,
      })}
    </div>,
    portalTarget,
  );
}
