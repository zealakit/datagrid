import type { KeyboardInput } from "./types.js";

/**
 * One key combination. `mod` means Ctrl or Cmd (the platform command key); `alt` combinations are
 * never bound. Letters match case-insensitively.
 */
export type KeyChord = {
  readonly key: string;
  readonly shift?: boolean;
  readonly mod?: boolean;
};

export type KeyboardIntentName =
  | "move-up"
  | "move-down"
  | "move-left"
  | "move-right"
  | "extend-up"
  | "extend-down"
  | "extend-left"
  | "extend-right"
  | "edge-up"
  | "edge-down"
  | "edge-left"
  | "edge-right"
  | "extend-edge-up"
  | "extend-edge-down"
  | "extend-edge-left"
  | "extend-edge-right"
  | "page-up"
  | "page-down"
  | "extend-page-up"
  | "extend-page-down"
  | "home"
  | "end"
  | "extend-home"
  | "extend-end"
  | "grid-start"
  | "grid-end"
  | "extend-grid-start"
  | "extend-grid-end"
  | "clear"
  | "select-row"
  | "select-column"
  | "select-all";

/**
 * Overrides for the default key bindings. A listed intent is bound to exactly the given chords
 * (its default chords stop working); `null` or an empty list disables it. Unlisted intents keep
 * their defaults. Tab, Enter, Escape, F2 and type-to-edit are not rebindable.
 */
export type KeyboardBindings = Partial<
  Record<KeyboardIntentName | OptInIntentName, readonly KeyChord[] | null>
>;

/**
 * Intents with no default chord: they stay unbound (so Ctrl+D / Ctrl+R keep their browser meaning)
 * until an application binds them.
 */
export type OptInIntentName = "fill-down" | "fill-right";

/** The opt-in intent bound to this input, if any. */
export function matchOptInIntent(
  input: KeyboardInput,
  bindings: KeyboardBindings | undefined,
): OptInIntentName | null {
  for (const name of ["fill-down", "fill-right"] as const) {
    if (bindings?.[name]?.some((chord) => matches(chord, input))) {
      return name;
    }
  }

  return null;
}

const arrows = [
  ["up", "ArrowUp"],
  ["down", "ArrowDown"],
  ["left", "ArrowLeft"],
  ["right", "ArrowRight"],
] as const;

function buildDefaults(): Record<KeyboardIntentName, readonly KeyChord[]> {
  const defaults: Partial<Record<KeyboardIntentName, readonly KeyChord[]>> = {};

  for (const [name, key] of arrows) {
    defaults[`move-${name}`] = [{ key }];
    defaults[`extend-${name}`] = [{ key, shift: true }];
    defaults[`edge-${name}`] = [{ key, mod: true }];
    defaults[`extend-edge-${name}`] = [{ key, mod: true, shift: true }];
  }

  defaults["page-up"] = [{ key: "PageUp" }];
  defaults["page-down"] = [{ key: "PageDown" }];
  defaults["extend-page-up"] = [{ key: "PageUp", shift: true }];
  defaults["extend-page-down"] = [{ key: "PageDown", shift: true }];
  defaults.home = [{ key: "Home" }];
  defaults.end = [{ key: "End" }];
  defaults["extend-home"] = [{ key: "Home", shift: true }];
  defaults["extend-end"] = [{ key: "End", shift: true }];
  defaults["grid-start"] = [{ key: "Home", mod: true }];
  defaults["grid-end"] = [{ key: "End", mod: true }];
  defaults["extend-grid-start"] = [{ key: "Home", mod: true, shift: true }];
  defaults["extend-grid-end"] = [{ key: "End", mod: true, shift: true }];
  defaults.clear = [{ key: "Delete" }, { key: "Backspace" }];
  defaults["select-row"] = [{ key: " ", shift: true }];
  defaults["select-column"] = [{ key: " ", mod: true }];
  defaults["select-all"] = [{ key: "a", mod: true }];

  return defaults as Record<KeyboardIntentName, readonly KeyChord[]>;
}

export const DEFAULT_KEYBOARD_BINDINGS: Readonly<Record<KeyboardIntentName, readonly KeyChord[]>> =
  Object.freeze(buildDefaults());

function matches(chord: KeyChord, input: KeyboardInput): boolean {
  return (
    !input.altKey &&
    chord.key.toLowerCase() === input.key.toLowerCase() &&
    (chord.shift ?? false) === input.shiftKey &&
    (chord.mod ?? false) === (input.ctrlKey || input.metaKey)
  );
}

/** True when the default bindings give this input a grid meaning (before any override). */
export function isDefaultChord(input: KeyboardInput): boolean {
  for (const chords of Object.values(DEFAULT_KEYBOARD_BINDINGS)) {
    if (chords.some((chord) => matches(chord, input))) {
      return true;
    }
  }

  return false;
}

/**
 * Applies binding overrides by rewriting the input to the default chord of the intent it is bound
 * to, so one handler serves every binding. Returns `null` when the input only matched a default
 * chord of an intent that was rebound or disabled.
 */
export function resolveKeyboardBindings(
  input: KeyboardInput,
  bindings: KeyboardBindings | undefined,
): KeyboardInput | null {
  if (!bindings) {
    return input;
  }

  for (const name of Object.keys(bindings).filter(
    (key) => key in DEFAULT_KEYBOARD_BINDINGS,
  ) as KeyboardIntentName[]) {
    const chords = bindings[name];

    if (chords?.some((chord) => matches(chord, input))) {
      const target = DEFAULT_KEYBOARD_BINDINGS[name][0] as KeyChord;

      return {
        ...input,
        key: target.key,
        shiftKey: target.shift ?? false,
        ctrlKey: target.mod ?? false,
        metaKey: false,
        isPrintable: Array.from(target.key).length === 1,
      };
    }
  }

  for (const name of Object.keys(bindings).filter(
    (key) => key in DEFAULT_KEYBOARD_BINDINGS,
  ) as KeyboardIntentName[]) {
    if (DEFAULT_KEYBOARD_BINDINGS[name].some((chord) => matches(chord, input))) {
      return null;
    }
  }

  return input;
}
