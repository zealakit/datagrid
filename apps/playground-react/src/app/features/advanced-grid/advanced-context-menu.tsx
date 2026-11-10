import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, ReactElement } from "react";
import { createPortal } from "react-dom";
import type { DataGridContextMenuResult } from "@zealakit/data-grid-react";
import type { AdvancedColumnId, Employee } from "./model";

type AdvancedContextMenuProps = {
  readonly controller: DataGridContextMenuResult<Employee, number, AdvancedColumnId>;
};

const GROUP_LABELS: Readonly<Record<string, string>> = {
  clipboard: "Clipboard",
  selection: "Selection",
};

const ACTION_ICONS: Readonly<Record<string, string>> = {
  copy: "⧉",
  paste: "⇩",
  cut: "✂",
  clear: "⌫",
  "select-all": "▦",
};

const MENU_MARGIN = 8;

function groupLabel(group: string | undefined): string {
  return group ? (GROUP_LABELS[group] ?? group) : "Actions";
}

export function AdvancedContextMenu({ controller }: AdvancedContextMenuProps): ReactElement | null {
  const { state, actions, close, execute } = controller;
  const menuRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ left: 0, top: 0 });

  useLayoutEffect(() => {
    if (!state) {
      return;
    }

    const menu = menuRef.current;

    if (!menu) {
      return;
    }

    const rect = menu.getBoundingClientRect();
    const left = Math.min(
      Math.max(MENU_MARGIN, state.clientX),
      Math.max(MENU_MARGIN, window.innerWidth - rect.width - MENU_MARGIN),
    );
    const top = Math.min(
      Math.max(MENU_MARGIN, state.clientY),
      Math.max(MENU_MARGIN, window.innerHeight - rect.height - MENU_MARGIN),
    );

    setPosition({ left, top });

    const items = [...menu.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')];
    const firstEnabled = items.find((item) => item.getAttribute("aria-disabled") !== "true");

    if (firstEnabled) {
      firstEnabled.focus();
    } else {
      menu.focus();
    }
  }, [state]);

  useEffect(() => {
    if (!state) {
      return;
    }

    const handlePointerDown = (event: PointerEvent): void => {
      const target = event.target;

      if (target instanceof Node && menuRef.current?.contains(target)) {
        return;
      }

      close({ restoreFocus: false });
    };

    document.addEventListener("pointerdown", handlePointerDown, true);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
    };
  }, [close, state]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const menu = menuRef.current;

    if (!menu) {
      return;
    }

    const items = [...menu.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')];
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    const enabled = items.filter((item) => item.getAttribute("aria-disabled") !== "true");

    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }

    if (event.key === "Tab") {
      event.preventDefault();
      close();
      return;
    }

    if (enabled.length === 0) {
      return;
    }

    if (event.key === "Home") {
      event.preventDefault();
      enabled[0]?.focus();
      return;
    }

    if (event.key === "End") {
      event.preventDefault();
      enabled.at(-1)?.focus();
      return;
    }

    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") {
      return;
    }

    const enabledIndex = enabled.indexOf(items[current] as HTMLButtonElement);

    if (enabledIndex < 0) {
      event.preventDefault();
      enabled[0]?.focus();
      return;
    }

    const next =
      event.key === "ArrowDown"
        ? (enabledIndex + 1) % enabled.length
        : (enabledIndex - 1 + enabled.length) % enabled.length;

    event.preventDefault();
    enabled[next]?.focus();
  };

  if (!state) {
    return null;
  }

  let previousGroup: string | undefined;

  return createPortal(
    <div
      ref={menuRef}
      className="adg-context-menu"
      role="menu"
      aria-label="Cell actions"
      data-testid="adg-context-menu"
      tabIndex={-1}
      style={{ left: position.left, top: position.top }}
      onKeyDown={handleKeyDown}
      onContextMenu={(event) => event.preventDefault()}
    >
      {actions.map((action) => {
        const startsGroup = action.group !== previousGroup;

        previousGroup = action.group;

        return (
          <div key={action.id} role="presentation">
            {startsGroup ? (
              <>
                {action.group ? (
                  <div className="adg-context-group">{groupLabel(action.group)}</div>
                ) : null}
                {action.group === "selection" ? <hr className="adg-context-separator" /> : null}
              </>
            ) : null}
            <button
              type="button"
              role="menuitem"
              className="adg-context-item"
              aria-label={action.label}
              aria-disabled={action.disabled === true}
              data-testid={`adg-context-action-${action.id}`}
              tabIndex={-1}
              onMouseEnter={(event) => {
                if (!action.disabled) {
                  event.currentTarget.focus();
                }
              }}
              onClick={() => {
                if (!action.disabled) {
                  void execute(action.id);
                }
              }}
            >
              <span className="adg-context-icon" aria-hidden="true">
                {ACTION_ICONS[action.id] ?? "·"}
              </span>
              <span className="adg-context-label">{action.label}</span>
              {action.shortcut ? (
                <span className="adg-context-shortcut">{action.shortcut}</span>
              ) : null}
            </button>
          </div>
        );
      })}
    </div>,
    document.body,
  );
}
