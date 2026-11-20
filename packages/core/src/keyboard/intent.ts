import type { KeyboardInput, KeyboardIntent, KeyboardIntentState } from "./types.js";

export const NO_INTENT: KeyboardIntent = Object.freeze({ preventDefault: false });
export const CLAIM_INTENT: KeyboardIntent = Object.freeze({ preventDefault: true });

/**
 * Resolves whether the grid claims a key before the asynchronous command runs.
 * Mirrors the `handleKeyboardInput` guards: composition, editor ownership,
 * modifiers, and missing active cells are never claimed.
 */
export function getKeyboardIntent(
  input: KeyboardInput,
  state: KeyboardIntentState,
): KeyboardIntent {
  if (input.isComposing || input.editorClaimsKey || input.altKey) {
    return NO_INTENT;
  }

  if ((input.ctrlKey || input.metaKey) && input.key !== "Home" && input.key !== "End") {
    return NO_INTENT;
  }

  if (state.editing) {
    return input.key === "Tab" || input.key === "Enter" || input.key === "Escape"
      ? CLAIM_INTENT
      : NO_INTENT;
  }

  if (!state.hasActiveCell) {
    return NO_INTENT;
  }

  if (
    input.key === "ArrowUp" ||
    input.key === "ArrowDown" ||
    input.key === "ArrowLeft" ||
    input.key === "ArrowRight" ||
    input.key === "Tab" ||
    input.key === "Enter" ||
    input.key === "F2" ||
    input.key === "Home" ||
    input.key === "End" ||
    input.key === "PageUp" ||
    input.key === "PageDown"
  ) {
    return CLAIM_INTENT;
  }

  if (input.key === "Escape") {
    return NO_INTENT;
  }

  return input.isPrintable ? CLAIM_INTENT : NO_INTENT;
}
