import type { KeyboardEvent } from "react";

/** Composing Enter/Escape must stay inside the IME, never commit the grid draft. */
export function isComposingEvent(event: KeyboardEvent<HTMLElement>): boolean {
  const native = event.nativeEvent;

  return native.isComposing || native.keyCode === 229;
}

/**
 * Shared editor keyboard contract: keep Tab for grid navigation, and commit or
 * cancel explicitly for Enter/Escape. IME composition is left untouched.
 */
export function handleEditorKeyDown(
  event: KeyboardEvent<HTMLElement>,
  actions: {
    readonly commit: () => void;
    readonly cancel: () => void;
  },
): void {
  if (event.key !== "Tab") {
    event.stopPropagation();
  }

  if (isComposingEvent(event)) {
    return;
  }

  if (event.key === "Enter") {
    event.preventDefault();
    actions.commit();
  } else if (event.key === "Escape") {
    event.preventDefault();
    actions.cancel();
  }
}
