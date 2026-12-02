/**
 * Structural abort signal. Core is DOM-free, so it does not import the DOM `AbortSignal` type; the
 * runtime object is the platform `AbortSignal` (present in every supported browser and Node), so
 * it can be passed straight to `fetch`.
 */
export type GridAbortSignal = {
  readonly aborted: boolean;
  readonly reason?: unknown;
  addEventListener(type: "abort", listener: () => void, options?: { once?: boolean }): void;
  removeEventListener(type: "abort", listener: () => void): void;
};

/** Context passed to validators and commit handlers so apps can cancel in-flight work. */
export type GridOperationContext = {
  /**
   * Aborts when the grid is disposed, when the draft being validated is superseded or its edit
   * session ends, or (for validation) when the data changed under a pending paste.
   */
  readonly signal: GridAbortSignal;
};

declare const AbortController: new () => {
  readonly signal: GridAbortSignal;
  abort(reason?: unknown): void;
};

export type AbortScope = {
  readonly signal: GridAbortSignal;
  /** Stops watching. Must be called when the operation finishes. */
  end(): void;
};

/**
 * Creates an abort scope. `watch` registers a callback that is invoked on every state publish and
 * on disposal, and may call `abort`. Everything is released by `end`.
 */
export function createAbortScope(
  subscribe: (listener: () => void) => () => void,
  shouldAbort: () => boolean,
): AbortScope {
  const controller = new AbortController();
  const check = (): void => {
    if (!controller.signal.aborted && shouldAbort()) {
      controller.abort();
    }
  };
  const unsubscribe = subscribe(check);

  return {
    signal: controller.signal,
    end() {
      unsubscribe();
    },
  };
}
