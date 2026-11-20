import { createAbortScope } from "../foundation/index.js";
import type { AbortScope, GridOperationContext } from "../foundation/index.js";
import type { StoreKernelData } from "./types.js";

/**
 * Abort scopes for validators and commit handlers. The signal aborts on disposal and whenever
 * `shouldAbort` turns true after a state publish (checked on every notification pass).
 */
export function createOperationScopes<TRow, TRowId, TColumnId>(
  k: StoreKernelData<TRow, TRowId, TColumnId>,
) {
  function watch(shouldAbort: () => boolean): AbortScope {
    const scope = createAbortScope(
      (check) => {
        const stateListener = (): void => check();

        k.stateListeners.add(stateListener);
        k.disposeCallbacks.add(check);

        return () => {
          k.stateListeners.delete(stateListener);
          k.disposeCallbacks.delete(check);
        };
      },
      () => k.disposed || shouldAbort(),
    );

    return scope;
  }

  /** Runs `handler` with a signal that aborts only when the grid is disposed. */
  async function runCommit<TArg>(
    handler: (arg: TArg, context: GridOperationContext) => void | Promise<void>,
    arg: TArg,
  ): Promise<void> {
    const scope = watch(() => false);

    try {
      await handler(arg, { signal: scope.signal });
    } finally {
      scope.end();
    }
  }

  return { watch, runCommit };
}

export type OperationScopes<TRow, TRowId, TColumnId> = ReturnType<
  typeof createOperationScopes<TRow, TRowId, TColumnId>
>;
