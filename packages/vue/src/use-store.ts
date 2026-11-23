import { getCurrentScope, onScopeDispose, readonly, shallowRef } from "vue";
import type { Ref } from "vue";

/**
 * A readonly ref that follows an external store: it holds `getSnapshot()` and refreshes whenever
 * `subscribe`'s listener fires. The subscription ends with the current effect scope (component
 * unmount included). Snapshots are compared by identity, so unchanged snapshots do not trigger.
 */
export function useStoreRef<T>(
  subscribe: (listener: () => void) => () => void,
  getSnapshot: () => T,
): Readonly<Ref<T>> {
  const state = shallowRef<T>(getSnapshot());
  const unsubscribe = subscribe(() => {
    const next = getSnapshot();

    if (!Object.is(next, state.value)) {
      state.value = next;
    }
  });

  if (getCurrentScope()) {
    onScopeDispose(unsubscribe);
  }

  return readonly(state) as Readonly<Ref<T>>;
}
