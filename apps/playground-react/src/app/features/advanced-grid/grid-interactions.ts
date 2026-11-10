/**
 * Keyboard and pointer policy for the showcase's feature toggles.
 *
 * The adapter's `Grid` component runs consumer handlers first and skips its own
 * keyboard/pointer work when `preventDefault()` was called. These helpers
 * decide when a disabled feature must claim (and therefore swallow) an event.
 * They are pure so the toggle matrix can be unit tested.
 */
import type { FeatureFlags } from "./layout";
import { isAdvancedColumnId, type AdvancedColumnId } from "./model";

export type KeyLike = {
  readonly key: string;
  readonly altKey?: boolean;
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
  readonly shiftKey?: boolean;
};

const ARROW_KEYS: readonly string[] = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];

/** Printable = one non-space character, matching the adapter's own rule. */
export function isPrintableKey(key: string): boolean {
  return key.length > 0 && key !== " " && Array.from(key).length === 1;
}

export function isArrowKey(key: string): boolean {
  return ARROW_KEYS.includes(key);
}

/** Keys the keyboard bridge would turn into a new editing session. */
export function isEditStartKey(event: KeyLike): boolean {
  if (event.ctrlKey === true || event.metaKey === true || event.altKey === true) {
    return false;
  }

  return event.key === "Enter" || event.key === "F2" || isPrintableKey(event.key);
}

function hasCommandModifier(event: KeyLike): boolean {
  return event.ctrlKey === true || event.metaKey === true;
}

export function isUndoShortcut(event: KeyLike): boolean {
  return hasCommandModifier(event) && event.shiftKey !== true && event.key.toLowerCase() === "z";
}

export function isRedoShortcut(event: KeyLike): boolean {
  if (!hasCommandModifier(event)) {
    return false;
  }

  const key = event.key.toLowerCase();

  return key === "y" || (key === "z" && event.shiftKey === true);
}

/**
 * True when a disabled feature must block the key so the grid never performs
 * the corresponding command.
 */
export function blocksGridKey(
  event: KeyLike,
  features: Pick<FeatureFlags, "editing" | "rangeSelection" | "undo" | "redo">,
): boolean {
  if (!features.editing && isEditStartKey(event)) {
    return true;
  }

  if (!features.rangeSelection && event.shiftKey === true && isArrowKey(event.key)) {
    return true;
  }

  if (!features.undo && isUndoShortcut(event)) {
    return true;
  }

  return !features.redo && isRedoShortcut(event);
}

export type ParsedCellAddress = {
  readonly rowId: number;
  readonly columnId: AdvancedColumnId;
};

/** Reads the stable `{ rowId, columnId }` address a cell element carries. */
export function parseCellAddress(dataset: {
  readonly rowId?: string | undefined;
  readonly columnId?: string | undefined;
}): ParsedCellAddress | null {
  const { rowId, columnId } = dataset;

  if (rowId === undefined || columnId === undefined) {
    return null;
  }

  const parsedRowId = Number(rowId);

  if (!Number.isInteger(parsedRowId) || parsedRowId <= 0) {
    return null;
  }

  if (!isAdvancedColumnId(columnId)) {
    return null;
  }

  return { rowId: parsedRowId, columnId };
}
