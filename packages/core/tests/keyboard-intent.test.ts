import { describe, expect, it } from "vitest";
import {
  getKeyboardIntent,
  handleKeyboardInput,
  type KeyboardInput,
} from "../src/keyboard/index.js";
import { createGridStore } from "../src/grid/index.js";
import type { GridColumn, GridStore } from "../src/index.js";

type Person = { readonly id: number; readonly name: string };

const columns: readonly GridColumn<Person, string>[] = [
  { id: "name", getValue: (row) => row.name },
];

function createStore(): GridStore<Person, number, string> {
  return createGridStore<Person, number, string>({
    rows: [
      { id: 1, name: "Ada" },
      { id: 2, name: "Grace" },
    ],
    columns,
    getRowId: (row) => row.id,
  });
}

function keyInput(key: string, overrides: Partial<Omit<KeyboardInput, "key">> = {}): KeyboardInput {
  return {
    key,
    shiftKey: false,
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    isPrintable: false,
    isComposing: false,
    editorClaimsKey: false,
    ...overrides,
  };
}

type IntentCase = {
  readonly name: string;
  readonly input: KeyboardInput;
  readonly editing?: boolean;
  readonly select?: boolean;
  readonly expected: boolean;
};

const CASES: readonly IntentCase[] = [
  {
    name: "composition",
    input: keyInput("ArrowDown", { isComposing: true }),
    select: true,
    expected: false,
  },
  {
    name: "editor claim",
    input: keyInput("ArrowDown", { editorClaimsKey: true }),
    select: true,
    expected: false,
  },
  {
    name: "ctrl modifier on a key without a grid chord",
    input: keyInput("PageUp", { ctrlKey: true }),
    select: true,
    expected: false,
  },
  {
    name: "ctrl+arrow moves to the edge",
    input: keyInput("ArrowRight", { ctrlKey: true }),
    select: true,
    expected: true,
  },
  {
    name: "ctrl+a selects all",
    input: keyInput("a", { ctrlKey: true, isPrintable: true }),
    select: true,
    expected: true,
  },
  {
    name: "delete clears the selection",
    input: keyInput("Delete"),
    select: true,
    expected: true,
  },
  {
    name: "alt modifier",
    input: keyInput("ArrowRight", { altKey: true }),
    select: true,
    expected: false,
  },
  {
    name: "meta modifier on a key without a grid chord",
    input: keyInput("PageDown", { metaKey: true }),
    select: true,
    expected: false,
  },
  { name: "arrow navigation", input: keyInput("ArrowRight"), select: true, expected: true },
  { name: "tab navigation", input: keyInput("Tab"), select: true, expected: true },
  { name: "enter edit", input: keyInput("Enter"), select: true, expected: true },
  { name: "f2 edit", input: keyInput("F2"), select: true, expected: true },
  {
    name: "printable edit",
    input: keyInput("a", { isPrintable: true }),
    select: true,
    expected: true,
  },
  { name: "idle escape", input: keyInput("Escape"), select: true, expected: false },
  { name: "unsupported key", input: keyInput("Shift"), select: true, expected: false },
  { name: "no active cell", input: keyInput("ArrowRight"), expected: false },
  {
    name: "editing arrow",
    input: keyInput("ArrowRight"),
    select: true,
    editing: true,
    expected: false,
  },
  { name: "editing tab", input: keyInput("Tab"), select: true, editing: true, expected: true },
  { name: "editing enter", input: keyInput("Enter"), select: true, editing: true, expected: true },
  {
    name: "editing escape",
    input: keyInput("Escape"),
    select: true,
    editing: true,
    expected: true,
  },
];

describe("shared keyboard intent", () => {
  it("claims only keys that Core can handle", async () => {
    for (const testCase of CASES) {
      const store = createStore();

      if (testCase.select) {
        store.selectCell({ rowId: 1, columnId: "name" });
      }

      if (testCase.editing) {
        store.beginEdit({ rowId: 1, columnId: "name" });
      }

      const state = store.getState();
      const intent = getKeyboardIntent(testCase.input, {
        editing: state.editing !== null,
        hasActiveCell: state.activeCell !== null,
      });

      expect(intent.preventDefault, testCase.name).toBe(testCase.expected);
    }
  });

  it("does not drift from command resolution", async () => {
    for (const testCase of CASES) {
      const store = createStore();

      if (testCase.select) {
        store.selectCell({ rowId: 1, columnId: "name" });
      }

      if (testCase.editing) {
        store.beginEdit({ rowId: 1, columnId: "name" });
      }

      const state = store.getState();
      const intent = getKeyboardIntent(testCase.input, {
        editing: state.editing !== null,
        hasActiveCell: state.activeCell !== null,
      });
      const result = await handleKeyboardInput(store, testCase.input);
      const handled = result.status !== "ignored" && result.status !== "noop";

      expect(handled, testCase.name).toBe(intent.preventDefault);
    }
  });
});
