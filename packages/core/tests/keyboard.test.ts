import { describe, expect, it, vi } from "vitest";
import { createCellAddress } from "../src/foundation/index.js";
import {
  handleKeyboardInput,
  type KeyboardInput,
  type KeyboardResult,
} from "../src/keyboard/index.js";
import { createGridStore } from "../src/grid/index.js";
import type { EditCommitHandler, EditValidator, GridColumn, GridStore } from "../src/index.js";

type Person = {
  id: number;
  name: string;
  score: number;
};

const rows: readonly Person[] = [
  { id: 10, name: "Ada", score: 10 },
  { id: 20, name: "Grace", score: 20 },
  { id: 30, name: "Linus", score: 30 },
];

const columns: readonly GridColumn<Person, string>[] = [
  { id: "name", getValue: (row) => row.name },
  { id: "score", getValue: (row) => row.score },
];

const cellA = createCellAddress(10, "name");
const cellAScore = createCellAddress(10, "score");
const cellB = createCellAddress(20, "name");
const cellC = createCellAddress(30, "name");
const cellCScore = createCellAddress(30, "score");

type TestStoreOptions = {
  validateEdit?: EditValidator<Person, number, string>;
  commitEdit?: EditCommitHandler<Person, number, string>;
};

function createTestStore(options: TestStoreOptions = {}): GridStore<Person, number, string> {
  return createGridStore<Person, number, string>({
    rows,
    columns,
    getRowId: (row) => row.id,
    ...options,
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

function printableInput(
  value: string,
  overrides: Partial<Omit<KeyboardInput, "key">> = {},
): KeyboardInput {
  return keyInput(value, { ...overrides, isPrintable: true });
}

function expectEditStarted(
  result: KeyboardResult<number, string>,
): Extract<KeyboardResult<number, string>, { status: "edit-started" }> {
  if (result.status !== "edit-started") {
    throw new Error(`Expected edit-started, received ${result.status}`);
  }

  return result;
}

function expectCommitCompleted(
  result: KeyboardResult<number, string>,
): Extract<KeyboardResult<number, string>, { status: "commit-completed" }> {
  if (result.status !== "commit-completed") {
    throw new Error(`Expected commit-completed, received ${result.status}`);
  }

  return result;
}

function expectCommitBlocked(
  result: KeyboardResult<number, string>,
): Extract<KeyboardResult<number, string>, { status: "commit-blocked" }> {
  if (result.status !== "commit-blocked") {
    throw new Error(`Expected commit-blocked, received ${result.status}`);
  }

  return result;
}

async function startViaF2(
  store: GridStore<Person, number, string>,
  cell = cellA,
): Promise<KeyboardResult<number, string>> {
  store.selectCell(cell);
  return handleKeyboardInput(store, keyInput("F2"));
}

describe("keyboard navigation", () => {
  it("navigates with arrow keys and synchronizes active and selected cells", async () => {
    const store = createTestStore();

    store.selectCell(cellA);

    const right = await handleKeyboardInput(store, keyInput("ArrowRight"));

    expect(right.status).toBe("navigated");
    if (right.status === "navigated") {
      expect(right.navigation).toEqual({
        status: "moved",
        from: cellA,
        to: cellAScore,
        direction: "right",
      });
    }

    expect(store.getState().activeCell).toEqual(cellAScore);
    expect(store.getState().selectedCell).toEqual(cellAScore);
    expect(store.getState().version).toBe(2);

    const down = await handleKeyboardInput(store, keyInput("ArrowDown"));

    expect(down.status).toBe("navigated");
    if (down.status === "navigated") {
      expect(down.navigation.status).toBe("moved");
      if (down.navigation.status === "moved") {
        expect(down.navigation.to).toEqual(createCellAddress(20, "score"));
      }
    }

    expect(store.getState().activeCell).toEqual(createCellAddress(20, "score"));
    expect(store.getState().selectedCell).toEqual(createCellAddress(20, "score"));
  });

  it("clamps at navigation boundaries without changing selection", async () => {
    const store = createTestStore();

    store.selectCell(cellA);

    const topState = store.getState();

    const up = await handleKeyboardInput(store, keyInput("ArrowUp"));
    const left = await handleKeyboardInput(store, keyInput("ArrowLeft"));

    expect(up.status).toBe("navigated");
    if (up.status === "navigated") {
      expect(up.navigation).toEqual({
        status: "clamped",
        cell: cellA,
        direction: "up",
      });
    }
    expect(left.status).toBe("navigated");
    if (left.status === "navigated") {
      expect(left.navigation).toEqual({
        status: "clamped",
        cell: cellA,
        direction: "left",
      });
    }
    expect(store.getState()).toBe(topState);

    store.selectCell(cellCScore);
    const bottomState = store.getState();

    const down = await handleKeyboardInput(store, keyInput("ArrowDown"));
    const right = await handleKeyboardInput(store, keyInput("ArrowRight"));

    expect(down.status).toBe("navigated");
    if (down.status === "navigated") {
      expect(down.navigation).toEqual({
        status: "clamped",
        cell: cellCScore,
        direction: "down",
      });
    }
    expect(right.status).toBe("navigated");
    if (right.status === "navigated") {
      expect(right.navigation).toEqual({
        status: "clamped",
        cell: cellCScore,
        direction: "right",
      });
    }
    expect(store.getState()).toBe(bottomState);
  });

  it("moves horizontally with Tab and Shift+Tab and clamps at edges", async () => {
    const store = createTestStore();

    store.selectCell(cellA);

    const tab = await handleKeyboardInput(store, keyInput("Tab"));

    expect(tab.status).toBe("navigated");
    if (tab.status === "navigated") {
      expect(tab.navigation.status).toBe("moved");
      if (tab.navigation.status === "moved") {
        expect(tab.navigation.to).toEqual(cellAScore);
        expect(tab.navigation.direction).toBe("next");
      }
    }
    expect(store.getState().activeCell).toEqual(cellAScore);

    const shiftTab = await handleKeyboardInput(store, keyInput("Tab", { shiftKey: true }));

    expect(shiftTab.status).toBe("navigated");
    if (shiftTab.status === "navigated") {
      expect(shiftTab.navigation.status).toBe("moved");
      if (shiftTab.navigation.status === "moved") {
        expect(shiftTab.navigation.to).toEqual(cellA);
        expect(shiftTab.navigation.direction).toBe("previous");
      }
    }

    store.selectCell(cellAScore);

    const clampedNext = await handleKeyboardInput(store, keyInput("Tab"));

    expect(clampedNext.status).toBe("navigated");
    if (clampedNext.status === "navigated") {
      expect(clampedNext.navigation).toEqual({
        status: "clamped",
        cell: cellAScore,
        direction: "next",
      });
    }

    store.selectCell(cellA);

    const clampedPrevious = await handleKeyboardInput(store, keyInput("Tab", { shiftKey: true }));

    expect(clampedPrevious.status).toBe("navigated");
    if (clampedPrevious.status === "navigated") {
      expect(clampedPrevious.navigation).toEqual({
        status: "clamped",
        cell: cellA,
        direction: "previous",
      });
    }
  });

  it("uses stable row and column IDs rather than array positions", async () => {
    const store = createTestStore();

    store.selectCell(cellA);
    await handleKeyboardInput(store, keyInput("ArrowDown"));

    expect(store.getState().activeCell).toEqual(cellB);
    expect(store.getState().selectedCell).toEqual(cellB);

    await handleKeyboardInput(store, keyInput("ArrowDown"));

    expect(store.getState().activeCell).toEqual(cellC);
  });

  it("returns a predictable no-op when there is no active cell", async () => {
    const store = createTestStore();

    for (const input of [
      keyInput("ArrowRight"),
      keyInput("Tab"),
      keyInput("Enter"),
      keyInput("F2"),
      printableInput("A"),
    ]) {
      expect(await handleKeyboardInput(store, input)).toEqual({
        status: "noop",
        reason: "no-active-cell",
      });
    }

    expect(await handleKeyboardInput(store, keyInput("Escape"))).toEqual({
      status: "noop",
      reason: "no-active-session",
    });
    expect(store.getState().editing).toBeNull();
  });

  it("reports unavailable navigation when the active cell is not in the order", async () => {
    const store = createTestStore();

    store.selectCell(cellA);

    const orderlessStore: GridStore<Person, number, string> = {
      ...store,
      getNavigationOrder: () => ({
        rowIds: [],
        columnIds: [],
        getRowIndex: () => -1,
        getColumnIndex: () => -1,
      }),
    };

    const result = await handleKeyboardInput(orderlessStore, keyInput("ArrowRight"));

    expect(result.status).toBe("navigated");
    if (result.status === "navigated") {
      expect(result.navigation).toEqual({
        status: "unavailable",
        cell: cellA,
        direction: "right",
      });
    }
    expect(store.getState().activeCell).toEqual(cellA);
  });

  it("notifies only affected cells on navigation", async () => {
    const store = createTestStore();

    store.selectCell(cellA);

    const stateListener = vi.fn();
    const cellAListener = vi.fn();
    const cellBListener = vi.fn();
    const cellCListener = vi.fn();

    store.subscribe(stateListener);
    store.subscribeCell(cellA, cellAListener);
    store.subscribeCell(cellB, cellBListener);
    store.subscribeCell(cellC, cellCListener);

    const versionBefore = store.getState().version;

    await handleKeyboardInput(store, keyInput("ArrowDown"));

    expect(cellAListener).toHaveBeenCalledTimes(1);
    expect(cellBListener).toHaveBeenCalledTimes(1);
    expect(cellCListener).not.toHaveBeenCalled();
    expect(stateListener).toHaveBeenCalledTimes(1);
    expect(store.getState().version).toBe(versionBefore + 1);
  });
});

describe("keyboard editing commands", () => {
  it("starts editing the active cell with F2", async () => {
    const store = createTestStore();
    const result = await startViaF2(store);

    const started = expectEditStarted(result);

    expect(started.initialCharacter).toBeNull();
    expect(started.session.cell).toEqual(cellA);
    expect(started.session.initialValue).toBe("Ada");
    expect(started.session.draftValue).toBe("Ada");
    expect(store.getState().editing?.id).toBe(started.session.id);
  });

  it("does not start a duplicate session when F2 is repeated", async () => {
    const store = createTestStore();
    const first = expectEditStarted(await startViaF2(store));

    const second = await handleKeyboardInput(store, keyInput("F2"));

    expect(second).toEqual({
      status: "noop",
      reason: "editing-active",
    });
    expect(store.getState().editing?.id).toBe(first.session.id);
  });

  it("cancels an editing session with Escape and discards the draft", async () => {
    const store = createTestStore();
    const started = expectEditStarted(await startViaF2(store));

    store.updateDraft(started.session.id, "Ada Lovelace");

    const result = await handleKeyboardInput(store, keyInput("Escape"));

    expect(result).toEqual({
      status: "edit-cancelled",
      sessionId: started.session.id,
      cell: cellA,
    });
    expect(store.getState().editing).toBeNull();
    expect(rows[0]?.name).toBe("Ada");
  });

  it("returns a no-op for Escape without an editing session", async () => {
    const store = createTestStore();

    expect(await handleKeyboardInput(store, keyInput("Escape"))).toEqual({
      status: "noop",
      reason: "no-active-session",
    });
  });

  it("starts editing with a printable character that replaces the draft", async () => {
    const store = createTestStore();

    store.selectCell(cellA);

    const result = await handleKeyboardInput(store, printableInput("ế"));
    const started = expectEditStarted(result);

    expect(started.initialCharacter).toBe("ế");
    expect(started.session.initialValue).toBe("Ada");
    expect(started.session.draftValue).toBe("ế");
    expect(store.getState().editing?.draftValue).toBe("ế");
    expect(rows[0]?.name).toBe("Ada");
  });

  it("preserves the initial printable character exactly once", async () => {
    const store = createTestStore();

    store.selectCell(cellA);
    await handleKeyboardInput(store, printableInput("ế"));

    const session = store.getState().editing;

    expect(session?.draftValue).toBe("ế");
    expect(session?.draftValue).not.toBe("ếế");
    expect(session?.draftValue).not.toBe("Adaế");
  });

  it("does not seed a second character when typing while editing", async () => {
    const store = createTestStore();

    store.selectCell(cellA);
    const started = expectEditStarted(await handleKeyboardInput(store, printableInput("A")));

    const result = await handleKeyboardInput(store, printableInput("B"));

    expect(result).toEqual({
      status: "noop",
      reason: "editing-active",
    });
    expect(store.getState().editing?.id).toBe(started.session.id);
    expect(store.getState().editing?.draftValue).toBe("A");
  });

  it("ignores unclaimed arrow keys while editing", async () => {
    const store = createTestStore();
    const started = expectEditStarted(await startViaF2(store));

    for (const key of ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]) {
      expect(await handleKeyboardInput(store, keyInput(key))).toEqual({
        status: "noop",
        reason: "editing-active",
      });
      expect(await handleKeyboardInput(store, keyInput(key, { shiftKey: true }))).toEqual({
        status: "noop",
        reason: "editing-active",
      });
    }

    expect(store.getState().editing?.id).toBe(started.session.id);
    expect(store.getState().activeCell).toEqual(cellA);
    expect(store.getState().selectedCell).toEqual(cellA);
  });

  it("ignores editor-claimed arrows while editing", async () => {
    const store = createTestStore();
    const started = expectEditStarted(await startViaF2(store));

    expect(
      await handleKeyboardInput(store, keyInput("ArrowDown", { editorClaimsKey: true })),
    ).toEqual({ status: "ignored", reason: "editor-owned" });
    expect(store.getState().editing?.id).toBe(started.session.id);
    expect(store.getState().activeCell).toEqual(cellA);
  });

  it("starts editing with Enter when not editing", async () => {
    const store = createTestStore();

    store.selectCell(cellA);

    const result = await handleKeyboardInput(store, keyInput("Enter"));
    const started = expectEditStarted(result);

    expect(started.initialCharacter).toBeNull();
    expect(store.getState().editing?.id).toBe(started.session.id);
  });

  it("allows Shift-modified printable characters", async () => {
    const store = createTestStore();

    store.selectCell(cellA);

    const result = await handleKeyboardInput(store, printableInput("A", { shiftKey: true }));

    expectEditStarted(result);
    expect(store.getState().editing?.draftValue).toBe("A");
  });

  it("ignores printable characters with Ctrl, Alt, or Meta", async () => {
    for (const modifiers of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }]) {
      const store = createTestStore();

      store.selectCell(cellA);

      expect(await handleKeyboardInput(store, printableInput("A", modifiers))).toEqual({
        status: "ignored",
        reason: "modifier",
      });
      expect(store.getState().editing).toBeNull();
    }
  });

  it("ignores editor-claimed printable characters", async () => {
    const store = createTestStore();

    store.selectCell(cellA);

    const result = await handleKeyboardInput(store, printableInput("A", { editorClaimsKey: true }));

    expect(result).toEqual({ status: "ignored", reason: "editor-owned" });
    expect(store.getState().editing).toBeNull();
  });
});

describe("keyboard IME policy", () => {
  it("ignores composition input without starting editing", async () => {
    const store = createTestStore();

    store.selectCell(cellA);

    const result = await handleKeyboardInput(store, printableInput("ế", { isComposing: true }));

    expect(result).toEqual({ status: "ignored", reason: "composing" });
    expect(store.getState().editing).toBeNull();
  });

  it("ignores navigation and Enter during composition", async () => {
    const store = createTestStore();

    store.selectCell(cellA);

    for (const input of [
      keyInput("ArrowRight", { isComposing: true }),
      keyInput("Tab", { isComposing: true }),
      keyInput("Enter", { isComposing: true }),
      keyInput("Escape", { isComposing: true }),
    ]) {
      expect(await handleKeyboardInput(store, input)).toEqual({
        status: "ignored",
        reason: "composing",
      });
    }

    expect(store.getState().activeCell).toEqual(cellA);
    expect(store.getState().editing).toBeNull();
  });

  it("starts type-to-edit once composition has ended", async () => {
    const store = createTestStore();

    store.selectCell(cellA);

    expect(await handleKeyboardInput(store, printableInput("ế", { isComposing: true }))).toEqual({
      status: "ignored",
      reason: "composing",
    });

    const result = await handleKeyboardInput(store, printableInput("ế"));
    const started = expectEditStarted(result);

    expect(started.initialCharacter).toBe("ế");
    expect(started.session.draftValue).toBe("ế");
    expect(store.getState().editing?.draftValue).toBe("ế");
  });

  it("treats composition as higher priority than editor ownership", async () => {
    const store = createTestStore();

    store.selectCell(cellA);

    const result = await handleKeyboardInput(
      store,
      printableInput("A", {
        isComposing: true,
        editorClaimsKey: true,
      }),
    );

    expect(result).toEqual({ status: "ignored", reason: "composing" });
    expect(store.getState().editing).toBeNull();
  });
});

describe("keyboard commit and navigation", () => {
  it("commits with Enter and navigates down", async () => {
    const store = createTestStore();
    const started = expectEditStarted(await startViaF2(store));

    store.updateDraft(started.session.id, "Ada Lovelace");

    const result = await handleKeyboardInput(store, keyInput("Enter"));
    const completed = expectCommitCompleted(result);

    expect(completed.commit.status).toBe("committed");
    if (completed.commit.status === "committed") {
      expect(completed.commit.change).toMatchObject({
        cell: cellA,
        previousValue: "Ada",
        value: "Ada Lovelace",
      });
    }
    expect(completed.navigation).toEqual({
      status: "moved",
      from: cellA,
      to: cellB,
      direction: "down",
    });
    expect(store.getState().editing).toBeNull();
    expect(store.getState().activeCell).toEqual(cellB);
    expect(store.getState().selectedCell).toEqual(cellB);
    expect(rows[0]?.name).toBe("Ada");
  });

  it("commits with Shift+Enter and navigates up", async () => {
    const store = createTestStore();

    store.selectCell(cellB);
    const started = expectEditStarted(await handleKeyboardInput(store, keyInput("F2")));

    store.updateDraft(started.session.id, "Grace Hopper");

    const result = await handleKeyboardInput(store, keyInput("Enter", { shiftKey: true }));
    const completed = expectCommitCompleted(result);

    expect(completed.navigation).toEqual({
      status: "moved",
      from: cellB,
      to: cellA,
      direction: "up",
    });
    expect(store.getState().activeCell).toEqual(cellA);
  });

  it("commits with Tab and navigates next", async () => {
    const store = createTestStore();
    const started = expectEditStarted(await startViaF2(store));

    store.updateDraft(started.session.id, "Ada Lovelace");

    const result = await handleKeyboardInput(store, keyInput("Tab"));
    const completed = expectCommitCompleted(result);

    expect(completed.navigation).toEqual({
      status: "moved",
      from: cellA,
      to: cellAScore,
      direction: "next",
    });
    expect(store.getState().activeCell).toEqual(cellAScore);
  });

  it("commits with Shift+Tab and navigates previous", async () => {
    const store = createTestStore();

    store.selectCell(cellAScore);
    const started = expectEditStarted(await handleKeyboardInput(store, keyInput("F2")));

    store.updateDraft(started.session.id, "Ada Score");

    const result = await handleKeyboardInput(store, keyInput("Tab", { shiftKey: true }));
    const completed = expectCommitCompleted(result);

    expect(completed.navigation).toEqual({
      status: "moved",
      from: cellAScore,
      to: cellA,
      direction: "previous",
    });
    expect(store.getState().activeCell).toEqual(cellA);
  });

  it("commits at a boundary and stays on the cell", async () => {
    const store = createTestStore();

    store.selectCell(cellAScore);
    const started = expectEditStarted(await handleKeyboardInput(store, keyInput("F2")));

    store.updateDraft(started.session.id, "Ada Score");

    const result = await handleKeyboardInput(store, keyInput("Tab"));
    const completed = expectCommitCompleted(result);

    expect(completed.navigation).toEqual({
      status: "clamped",
      cell: cellAScore,
      direction: "next",
    });
    expect(store.getState().editing).toBeNull();
    expect(store.getState().activeCell).toEqual(cellAScore);
  });

  it("commits with Enter at the bottom boundary and stays", async () => {
    const store = createTestStore();

    store.selectCell(cellC);
    const started = expectEditStarted(await handleKeyboardInput(store, keyInput("F2")));

    store.updateDraft(started.session.id, "Linus Torvalds");

    const result = await handleKeyboardInput(store, keyInput("Enter"));
    const completed = expectCommitCompleted(result);

    expect(completed.commit.status).toBe("committed");
    expect(completed.navigation).toEqual({
      status: "clamped",
      cell: cellC,
      direction: "down",
    });
    expect(store.getState().editing).toBeNull();
    expect(store.getState().activeCell).toEqual(cellC);
  });

  it("navigates after a no-op commit", async () => {
    const store = createTestStore();
    await startViaF2(store);

    const result = await handleKeyboardInput(store, keyInput("Enter"));
    const completed = expectCommitCompleted(result);

    expect(completed.commit.status).toBe("unchanged");
    expect(completed.navigation).toEqual({
      status: "moved",
      from: cellA,
      to: cellB,
      direction: "down",
    });
    expect(store.getState().activeCell).toEqual(cellB);
  });

  it("blocks navigation when validation fails", async () => {
    const store = createTestStore({
      validateEdit: () => ({ valid: false, error: "required" }),
    });
    const started = expectEditStarted(await startViaF2(store));

    store.updateDraft(started.session.id, "");

    const result = await handleKeyboardInput(store, keyInput("Tab"));
    const blocked = expectCommitBlocked(result);

    expect(blocked.commit.status).toBe("validation-failed");
    expect(store.getState().editing?.id).toBe(started.session.id);
    expect(store.getState().activeCell).toEqual(cellA);
    expect(store.getState().selectedCell).toEqual(cellA);
  });

  it("blocks navigation when asynchronous validation fails", async () => {
    let resolveValidation: ((value: { valid: false; error: unknown }) => void) | undefined;
    const validation = new Promise<{ valid: false; error: unknown }>((resolve) => {
      resolveValidation = resolve;
    });
    const store = createTestStore({
      validateEdit: () => validation,
    });
    const started = expectEditStarted(await startViaF2(store));

    store.updateDraft(started.session.id, "Ada Lovelace");

    const pending = handleKeyboardInput(store, keyInput("Tab"));

    expect(store.getState().editing?.status).toBe("validating");
    expect(store.getState().activeCell).toEqual(cellA);

    resolveValidation?.({ valid: false, error: "required" });

    const blocked = expectCommitBlocked(await pending);

    expect(blocked.commit.status).toBe("validation-failed");
    expect(store.getState().editing?.id).toBe(started.session.id);
    expect(store.getState().activeCell).toEqual(cellA);
    expect(store.getState().selectedCell).toEqual(cellA);
  });

  it("blocks navigation when asynchronous commit orchestration rejects", async () => {
    const store = createTestStore({
      commitEdit: () => Promise.reject(new Error("persist failed")),
    });
    const started = expectEditStarted(await startViaF2(store));

    store.updateDraft(started.session.id, "Ada Lovelace");

    const result = await handleKeyboardInput(store, keyInput("Enter"));
    const blocked = expectCommitBlocked(result);

    expect(blocked.commit.status).toBe("commit-failed");
    expect(store.getState().editing?.id).toBe(started.session.id);
    expect(store.getState().activeCell).toEqual(cellA);
  });

  it("blocks navigation when commit orchestration fails", async () => {
    const store = createTestStore({
      commitEdit: () => {
        throw new Error("persist failed");
      },
    });
    const started = expectEditStarted(await startViaF2(store));

    store.updateDraft(started.session.id, "Ada Lovelace");

    const result = await handleKeyboardInput(store, keyInput("Enter"));
    const blocked = expectCommitBlocked(result);

    expect(blocked.commit.status).toBe("commit-failed");
    expect(store.getState().editing?.id).toBe(started.session.id);
    expect(store.getState().activeCell).toEqual(cellA);
  });

  it("waits for asynchronous validation before navigating", async () => {
    let resolveValidation: ((value: { valid: true }) => void) | undefined;
    const validation = new Promise<{ valid: true }>((resolve) => {
      resolveValidation = resolve;
    });
    const store = createTestStore({
      validateEdit: () => validation,
    });
    const started = expectEditStarted(await startViaF2(store));

    store.updateDraft(started.session.id, "Ada Lovelace");

    const pending = handleKeyboardInput(store, keyInput("Tab"));

    expect(store.getState().editing?.status).toBe("validating");
    expect(store.getState().activeCell).toEqual(cellA);

    resolveValidation?.({ valid: true });

    const completed = expectCommitCompleted(await pending);

    expect(completed.navigation.status).toBe("moved");
    expect(store.getState().activeCell).toEqual(cellAScore);
  });

  it("waits for asynchronous commit orchestration before navigating", async () => {
    let resolveCommit: (() => void) | undefined;
    const commit = new Promise<void>((resolve) => {
      resolveCommit = resolve;
    });
    const store = createTestStore({
      commitEdit: () => commit,
    });
    const started = expectEditStarted(await startViaF2(store));

    store.updateDraft(started.session.id, "Ada Lovelace");

    const pending = handleKeyboardInput(store, keyInput("Enter"));

    expect(store.getState().editing?.status).toBe("committing");
    expect(store.getState().activeCell).toEqual(cellA);

    resolveCommit?.();

    const completed = expectCommitCompleted(await pending);

    expect(completed.navigation.status).toBe("moved");
    expect(store.getState().activeCell).toEqual(cellB);
  });

  it("handles duplicate commit requests without navigating twice", async () => {
    let resolveValidation: ((value: { valid: true }) => void) | undefined;
    const validation = new Promise<{ valid: true }>((resolve) => {
      resolveValidation = resolve;
    });
    const store = createTestStore({
      validateEdit: () => validation,
    });
    const started = expectEditStarted(await startViaF2(store));

    store.updateDraft(started.session.id, "Ada Lovelace");

    const first = handleKeyboardInput(store, keyInput("Tab"));
    const second = await handleKeyboardInput(store, keyInput("Tab"));

    const blocked = expectCommitBlocked(second);

    expect(blocked.commit.status).toBe("commit-in-progress");
    expect(store.getState().activeCell).toEqual(cellA);

    resolveValidation?.({ valid: true });

    const completed = expectCommitCompleted(await first);

    expect(completed.navigation.status).toBe("moved");
    expect(store.getState().activeCell).toEqual(cellAScore);
  });

  it("rejects Escape while commit orchestration is pending", async () => {
    let resolveCommit: (() => void) | undefined;
    const commit = new Promise<void>((resolve) => {
      resolveCommit = resolve;
    });
    const store = createTestStore({
      commitEdit: () => commit,
    });
    const started = expectEditStarted(await startViaF2(store));

    store.updateDraft(started.session.id, "Ada Lovelace");

    const pending = handleKeyboardInput(store, keyInput("Enter"));

    expect(store.getState().editing?.status).toBe("committing");
    expect(await handleKeyboardInput(store, keyInput("Escape"))).toEqual({
      status: "noop",
      reason: "commit-in-progress",
    });
    expect(store.getState().editing?.status).toBe("committing");

    resolveCommit?.();
    expectCommitCompleted(await pending);
  });
});

describe("keyboard editor ownership", () => {
  it("ignores editor-claimed navigation and editing keys", async () => {
    const store = createTestStore();

    store.selectCell(cellA);

    for (const input of [
      keyInput("ArrowDown", { editorClaimsKey: true }),
      keyInput("Tab", { editorClaimsKey: true }),
      keyInput("Enter", { editorClaimsKey: true }),
      keyInput("Escape", { editorClaimsKey: true }),
      keyInput("F2", { editorClaimsKey: true }),
      printableInput("A", { editorClaimsKey: true }),
    ]) {
      expect(await handleKeyboardInput(store, input)).toEqual({
        status: "ignored",
        reason: "editor-owned",
      });
    }

    expect(store.getState().activeCell).toEqual(cellA);
    expect(store.getState().selectedCell).toEqual(cellA);
    expect(store.getState().editing).toBeNull();
  });

  it("keeps an active editor session when Tab, Enter, or Escape is claimed", async () => {
    const store = createTestStore();
    const started = expectEditStarted(await startViaF2(store));

    for (const input of [
      keyInput("Tab", { editorClaimsKey: true }),
      keyInput("Enter", { editorClaimsKey: true }),
      keyInput("Escape", { editorClaimsKey: true }),
    ]) {
      expect(await handleKeyboardInput(store, input)).toEqual({
        status: "ignored",
        reason: "editor-owned",
      });
    }

    expect(store.getState().editing?.id).toBe(started.session.id);
    expect(store.getState().activeCell).toEqual(cellA);
  });

  it("ignores editor-claimed text without corrupting selection", async () => {
    const store = createTestStore();

    store.selectCell(cellB);

    expect(
      await handleKeyboardInput(store, printableInput("x", { editorClaimsKey: true })),
    ).toEqual({ status: "ignored", reason: "editor-owned" });
    expect(store.getState().editing).toBeNull();
    expect(store.getState().activeCell).toEqual(cellB);
    expect(store.getState().selectedCell).toEqual(cellB);
  });
});

describe("keyboard modifier and unsupported keys", () => {
  it("ignores shortcuts with Ctrl, Alt, or Meta", async () => {
    for (const modifiers of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }]) {
      const store = createTestStore();

      store.selectCell(cellA);

      expect(await handleKeyboardInput(store, keyInput("Tab", modifiers))).toEqual({
        status: "ignored",
        reason: "modifier",
      });
      expect(store.getState().activeCell).toEqual(cellA);
    }
  });

  it("extends a range with Shift+Arrow", async () => {
    const store = createTestStore();

    store.selectCell(cellA);

    const result = await handleKeyboardInput(store, keyInput("ArrowRight", { shiftKey: true }));

    expect(result.status).toBe("range-extended");

    if (result.status === "range-extended") {
      expect(result.range).toEqual({
        anchor: cellA,
        focus: cellAScore,
        rowStart: 10,
        rowEnd: 10,
        columnStart: "name",
        columnEnd: "score",
        rowDirection: "none",
        columnDirection: "forward",
      });
    }

    expect(store.getState().activeCell).toEqual(cellAScore);
    expect(store.getState().selectedCell).toEqual(cellAScore);
    expect(store.getRange()).toEqual({
      anchor: cellA,
      focus: cellAScore,
      rowStart: 10,
      rowEnd: 10,
      columnStart: "name",
      columnEnd: "score",
      rowDirection: "none",
      columnDirection: "forward",
    });
  });

  it("does not create a range when Shift+Arrow is clamped at a boundary", async () => {
    const store = createTestStore();

    store.selectCell(cellA);

    const result = await handleKeyboardInput(store, keyInput("ArrowLeft", { shiftKey: true }));

    expect(result.status).toBe("range-extended");

    if (result.status === "range-extended") {
      expect(result.range).toBeNull();
      expect(result.navigation).toEqual({
        status: "clamped",
        cell: cellA,
        direction: "left",
      });
    }

    expect(store.getState().activeCell).toEqual(cellA);
    expect(store.getState().range).toBeNull();
  });

  it("ignores unsupported named keys", async () => {
    const store = createTestStore();

    store.selectCell(cellA);

    expect(await handleKeyboardInput(store, keyInput("F4"))).toEqual({
      status: "ignored",
      reason: "unsupported",
    });
    expect(store.getState().activeCell).toEqual(cellA);
  });
});
