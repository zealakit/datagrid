import { isDefaultChord, matchOptInIntent, resolveKeyboardBindings } from "./bindings.js";
import type { KeyboardBindings } from "./bindings.js";
import type { KeyboardInput, KeyboardIntent, KeyboardIntentState } from "./types.js";

export const NO_INTENT: KeyboardIntent = Object.freeze({ preventDefault: false });
export const CLAIM_INTENT: KeyboardIntent = Object.freeze({ preventDefault: true });

/**
 * Resolves whether the grid claims a key before the asynchronous command runs.
 * Mirrors the `handleKeyboardInput` guards: composition, editor ownership,
 * modifiers, and missing active cells are never claimed.
 */
export function getKeyboardIntent(
  rawInput: KeyboardInput,
  state: KeyboardIntentState,
  options?: { readonly bindings?: KeyboardBindings },
): KeyboardIntent {
  if (rawInput.isComposing || rawInput.editorClaimsKey || rawInput.altKey) {
    return NO_INTENT;
  }

  if (matchOptInIntent(rawInput, options?.bindings) !== null) {
    return state.editing ? NO_INTENT : CLAIM_INTENT;
  }

  const input = resolveKeyboardBindings(rawInput, options?.bindings);

  if (input === null) {
    return NO_INTENT;
  }

  if ((input.ctrlKey || input.metaKey) && !isDefaultChord(input)) {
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
    input.key === "PageDown" ||
    input.key === "Delete" ||
    input.key === "Backspace"
  ) {
    return CLAIM_INTENT;
  }

  if (input.key === " " ? input.shiftKey || input.ctrlKey || input.metaKey : false) {
    return CLAIM_INTENT;
  }

  if ((input.ctrlKey || input.metaKey) && input.key.toLowerCase() === "a") {
    return CLAIM_INTENT;
  }

  if (input.key === "Escape") {
    return NO_INTENT;
  }

  return input.isPrintable ? CLAIM_INTENT : NO_INTENT;
}
