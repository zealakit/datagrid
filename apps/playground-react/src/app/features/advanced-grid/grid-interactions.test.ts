import { describe, expect, it } from "vitest";
import {
  blocksGridKey,
  isArrowKey,
  isEditStartKey,
  isPrintableKey,
  isRedoShortcut,
  isUndoShortcut,
  parseCellAddress,
} from "./grid-interactions";
import { DEFAULT_FEATURES, type FeatureFlags } from "./layout";

function key(overrides: {
  readonly key: string;
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
  readonly shiftKey?: boolean;
  readonly altKey?: boolean;
}) {
  return overrides;
}

function features(overrides: Partial<FeatureFlags>): FeatureFlags {
  return { ...DEFAULT_FEATURES, ...overrides };
}

describe("edit-start keys", () => {
  it("treats Enter, F2, and single printable characters as edit starts", () => {
    expect(isEditStartKey(key({ key: "Enter" }))).toBe(true);
    expect(isEditStartKey(key({ key: "F2" }))).toBe(true);
    expect(isEditStartKey(key({ key: "a" }))).toBe(true);
    expect(isEditStartKey(key({ key: "A", shiftKey: true }))).toBe(true);
    expect(isEditStartKey(key({ key: "🚀" }))).toBe(true);
  });

  it("ignores navigation, Tab, space, and modifier shortcuts", () => {
    expect(isEditStartKey(key({ key: "Tab" }))).toBe(false);
    expect(isEditStartKey(key({ key: "ArrowDown" }))).toBe(false);
    expect(isEditStartKey(key({ key: " " }))).toBe(false);
    expect(isEditStartKey(key({ key: "a", ctrlKey: true }))).toBe(false);
    expect(isEditStartKey(key({ key: "a", metaKey: true }))).toBe(false);
  });

  it("classifies printable characters and arrows", () => {
    expect(isPrintableKey("z")).toBe(true);
    expect(isPrintableKey("Shift")).toBe(false);
    expect(isArrowKey("ArrowLeft")).toBe(true);
    expect(isArrowKey("Enter")).toBe(false);
  });
});

describe("history shortcuts", () => {
  it("recognizes undo and redo on both command modifiers", () => {
    expect(isUndoShortcut(key({ key: "z", ctrlKey: true }))).toBe(true);
    expect(isUndoShortcut(key({ key: "Z", metaKey: true }))).toBe(true);
    expect(isUndoShortcut(key({ key: "z", ctrlKey: true, shiftKey: true }))).toBe(false);

    expect(isRedoShortcut(key({ key: "y", ctrlKey: true }))).toBe(true);
    expect(isRedoShortcut(key({ key: "z", ctrlKey: true, shiftKey: true }))).toBe(true);
    expect(isRedoShortcut(key({ key: "z", metaKey: true, shiftKey: true }))).toBe(true);
    expect(isRedoShortcut(key({ key: "z", ctrlKey: true }))).toBe(false);
  });
});

describe("disabled feature policies", () => {
  it("blocks edit-start keys only when editing is disabled", () => {
    const disabled = features({ editing: false });

    expect(blocksGridKey(key({ key: "F2" }), disabled)).toBe(true);
    expect(blocksGridKey(key({ key: "Enter" }), disabled)).toBe(true);
    expect(blocksGridKey(key({ key: "x" }), disabled)).toBe(true);
    expect(blocksGridKey(key({ key: "ArrowRight" }), disabled)).toBe(false);
    expect(blocksGridKey(key({ key: "Tab" }), disabled)).toBe(false);
    expect(blocksGridKey(key({ key: "F2" }), DEFAULT_FEATURES)).toBe(false);
  });

  it("blocks Shift+Arrow only when range selection is disabled", () => {
    const disabled = features({ rangeSelection: false });

    expect(blocksGridKey(key({ key: "ArrowDown", shiftKey: true }), disabled)).toBe(true);
    expect(blocksGridKey(key({ key: "ArrowDown" }), disabled)).toBe(false);
    expect(blocksGridKey(key({ key: "ArrowDown", shiftKey: true }), DEFAULT_FEATURES)).toBe(false);
    expect(blocksGridKey(key({ key: "Tab", shiftKey: true }), disabled)).toBe(false);
  });

  it("blocks only the disabled history shortcut", () => {
    const noUndo = features({ undo: false });
    const noRedo = features({ redo: false });

    expect(blocksGridKey(key({ key: "z", ctrlKey: true }), noUndo)).toBe(true);
    expect(blocksGridKey(key({ key: "z", ctrlKey: true, shiftKey: true }), noUndo)).toBe(false);

    expect(blocksGridKey(key({ key: "y", ctrlKey: true }), noRedo)).toBe(true);
    expect(blocksGridKey(key({ key: "z", ctrlKey: true, shiftKey: true }), noRedo)).toBe(true);
    expect(blocksGridKey(key({ key: "z", ctrlKey: true }), noRedo)).toBe(false);
  });
});

describe("cell address parsing", () => {
  it("reads a valid stable address", () => {
    expect(parseCellAddress({ rowId: "12", columnId: "salary" })).toEqual({
      rowId: 12,
      columnId: "salary",
    });
  });

  it("rejects missing, non-numeric, and unknown columns", () => {
    expect(parseCellAddress({ columnId: "name" })).toBeNull();
    expect(parseCellAddress({ rowId: "1" })).toBeNull();
    expect(parseCellAddress({ rowId: "0", columnId: "name" })).toBeNull();
    expect(parseCellAddress({ rowId: "1.5", columnId: "name" })).toBeNull();
    expect(parseCellAddress({ rowId: "abc", columnId: "name" })).toBeNull();
    expect(parseCellAddress({ rowId: "1", columnId: "not-a-column" })).toBeNull();
  });
});
