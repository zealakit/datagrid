import { useEffect } from "react";
import type { KeyboardEvent, RefObject, ReactElement, ReactNode } from "react";
import type { DataGridEditorA11y, DataGridEditError } from "@zealakit/data-grid-react";

export type EditorFrameProps = {
  readonly a11y: DataGridEditorA11y;
  readonly error: DataGridEditError | null;
  readonly children: ReactNode;
};

/** App-owned editing shell: the adapter never renders editor chrome. */
export function EditorFrame({ a11y, error, children }: EditorFrameProps): ReactElement {
  return (
    <div className="adg-editor">
      {children}
      {error && a11y.errorProps ? (
        <span className="adg-editor-error" {...a11y.errorProps}>
          {String(error.cause)}
        </span>
      ) : null}
    </div>
  );
}

/** Registers the editor's primary control so the adapter can focus it. */
export function useEditorFocus(
  ref: RefObject<HTMLElement | null>,
  registerFocusTarget: (element: HTMLElement | null) => void,
): void {
  useEffect(() => {
    registerFocusTarget(ref.current);
    return () => registerFocusTarget(null);
  }, [ref, registerFocusTarget]);
}

export function isComposingEvent(event: KeyboardEvent<HTMLElement>): boolean {
  const native = event.nativeEvent;

  return native.isComposing || native.keyCode === 229;
}

/**
 * Editor-owned keyboard contract used by every editor in this example:
 * - stop grid propagation for every key except Tab, so Tab keeps the grid's
 *   commit-and-navigate path;
 * - never commit while an IME composition is active;
 * - Enter commits, Escape cancels, nothing else is claimed.
 */
export function handleEditorKeyDown(
  event: KeyboardEvent<HTMLElement>,
  actions: { readonly commit: () => void; readonly cancel: () => void },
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
