import { useCallback } from "react";
import type { KeyboardEvent, KeyboardEventHandler, RefObject } from "react";
import { useIsomorphicLayoutEffect } from "../shared/use-isomorphic-layout-effect.js";
import type { DataGridEditorKeyboardOptions } from "../types/index.js";

/** True while an IME composition owns the key, including legacy keyCode 229. */
export function isDataGridEditorComposing(event: KeyboardEvent<HTMLElement>): boolean {
  const native = event.nativeEvent;

  return native.isComposing || native.keyCode === 229;
}

/**
 * Registers the editor's focus target for as long as it is mounted. This is the
 * same contract used by the built-in editor slot, including portal targets.
 */
export function useDataGridEditorFocusTarget<T extends HTMLElement>(
  ref: RefObject<T | null>,
  registerFocusTarget: (element: HTMLElement | null) => void,
): void {
  useIsomorphicLayoutEffect(() => {
    registerFocusTarget(ref.current);

    return () => {
      registerFocusTarget(null);
    };
  }, [ref, registerFocusTarget]);
}

/**
 * Shared editor keyboard policy: Tab stays with grid navigation, Enter commits,
 * Escape cancels, and IME composition is never claimed. A custom `onKeyDown`
 * runs first and can call `preventDefault()` to opt out for specific keys.
 * It never commits on blur or unmount.
 */
export function useDataGridEditorKeyboard(
  options: DataGridEditorKeyboardOptions,
): KeyboardEventHandler<HTMLElement> {
  const { commit, cancel, commitToRange, onKeyDown } = options;

  return useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      onKeyDown?.(event);

      if (event.defaultPrevented) {
        return;
      }

      if (event.key !== "Tab") {
        event.stopPropagation();
      }

      if (isDataGridEditorComposing(event)) {
        return;
      }

      if (event.key === "Enter") {
        event.preventDefault();
        void ((event.ctrlKey || event.metaKey) && commitToRange ? commitToRange() : commit());
      } else if (event.key === "Escape") {
        event.preventDefault();
        cancel();
      }
    },
    [cancel, commit, commitToRange, onKeyDown],
  );
}
