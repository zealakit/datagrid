// @vitest-environment jsdom
import { useRef } from "react";
import type { KeyboardEventHandler, ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useDataGridEditorFocusTarget, useDataGridEditorKeyboard } from "../src/index.js";

function FocusHarness({
  register,
}: {
  readonly register: (element: HTMLElement | null) => void;
}): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  useDataGridEditorFocusTarget(inputRef, register);

  return <input ref={inputRef} data-testid="focus-input" />;
}

function KeyboardHarness({
  commit,
  cancel,
  onKeyDown,
}: {
  readonly commit: () => void;
  readonly cancel: () => void;
  readonly onKeyDown?: KeyboardEventHandler<HTMLElement>;
}): ReactElement {
  const handler = useDataGridEditorKeyboard({
    commit,
    cancel,
    ...(onKeyDown ? { onKeyDown } : {}),
  });

  return <input data-testid="keyboard-input" onKeyDown={handler} />;
}

afterEach(cleanup);

describe("editor focus target utility", () => {
  it("registers the mounted element and clears it on unmount", () => {
    const register = vi.fn();
    const view = render(<FocusHarness register={register} />);
    const input = screen.getByTestId("focus-input");

    expect(register).toHaveBeenLastCalledWith(input);
    view.unmount();
    expect(register).toHaveBeenLastCalledWith(null);
  });
});

describe("editor keyboard utility", () => {
  it("commits on Enter and cancels on Escape", () => {
    const commit = vi.fn();
    const cancel = vi.fn();
    render(<KeyboardHarness commit={commit} cancel={cancel} />);
    const input = screen.getByTestId("keyboard-input");

    expect(fireEvent.keyDown(input, { key: "Enter" })).toBe(false);
    expect(commit).toHaveBeenCalledTimes(1);
    expect(cancel).not.toHaveBeenCalled();

    expect(fireEvent.keyDown(input, { key: "Escape" })).toBe(false);
    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it("leaves Tab for grid navigation", () => {
    const commit = vi.fn();
    const cancel = vi.fn();
    render(<KeyboardHarness commit={commit} cancel={cancel} />);
    const input = screen.getByTestId("keyboard-input");

    expect(fireEvent.keyDown(input, { key: "Tab" })).toBe(true);
    expect(commit).not.toHaveBeenCalled();
    expect(cancel).not.toHaveBeenCalled();
  });

  it("does not claim IME composition keys", () => {
    const commit = vi.fn();
    const cancel = vi.fn();
    render(<KeyboardHarness commit={commit} cancel={cancel} />);
    const input = screen.getByTestId("keyboard-input");

    expect(fireEvent.keyDown(input, { key: "Enter", keyCode: 229 })).toBe(true);
    expect(fireEvent.keyDown(input, { key: "Escape", keyCode: 229 })).toBe(true);
    expect(commit).not.toHaveBeenCalled();
    expect(cancel).not.toHaveBeenCalled();
  });

  it("lets a custom handler opt out with preventDefault", () => {
    const commit = vi.fn();
    const cancel = vi.fn();
    const onKeyDown = vi.fn((event: React.KeyboardEvent<HTMLElement>) => {
      if (event.key === "Enter") {
        event.preventDefault();
      }
    });
    render(<KeyboardHarness commit={commit} cancel={cancel} onKeyDown={onKeyDown} />);
    const input = screen.getByTestId("keyboard-input");

    fireEvent.keyDown(input, { key: "Enter" });
    expect(onKeyDown).toHaveBeenCalledTimes(1);
    expect(commit).not.toHaveBeenCalled();
  });
});
