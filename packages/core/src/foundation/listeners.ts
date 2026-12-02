/**
 * Adds `listener` to a plain listener set and returns an idempotent unsubscribe.
 */
export function subscribeSet(set: Set<() => void>, listener: () => void): () => void;
export function subscribeSet<TListener>(set: Set<TListener>, listener: TListener): () => void;
export function subscribeSet<TListener>(set: Set<TListener>, listener: TListener): () => void {
  set.add(listener);

  let subscribed = true;

  return () => {
    if (!subscribed) {
      return;
    }

    subscribed = false;
    set.delete(listener);
  };
}

/**
 * Adds `listener` under `key` in a keyed listener map and returns an idempotent unsubscribe that
 * prunes the key's set once it is empty.
 */
export function subscribeKeyed<TKey>(
  map: Map<TKey, Set<() => void>>,
  key: TKey,
  listener: () => void,
): () => void {
  let listeners = map.get(key);

  if (!listeners) {
    listeners = new Set();
    map.set(key, listeners);
  }

  listeners.add(listener);

  let subscribed = true;

  return () => {
    if (!subscribed) {
      return;
    }

    subscribed = false;
    const current = map.get(key);

    if (!current) {
      return;
    }

    current.delete(listener);

    if (current.size === 0) {
      map.delete(key);
    }
  };
}

/** Which notification path a listener ran on; passed to `onListenerError`. */
export type ListenerErrorSource =
  | "state"
  | "range"
  | "cell"
  | "header-selection"
  | "sizing"
  | "history";

export type ListenerErrorContext = { readonly source: ListenerErrorSource };

export type ListenerErrorHandler = (error: unknown, context: ListenerErrorContext) => void;

/**
 * Isolates listener failures. `run` invokes one listener and captures its error so the rest of the
 * notification pass still runs; `settle` ends a pass by rethrowing what was captured (the first
 * error, or an `AggregateError`). With an `onListenerError` handler errors are reported to it and
 * never rethrown. Core does not log.
 */
export type ListenerGuard = {
  run(source: ListenerErrorSource, listener: () => void): void;
  /** Like `run`, passing one argument without allocating a closure (hot notification path). */
  runWith<TArg>(source: ListenerErrorSource, listener: (arg: TArg) => void, arg: TArg): void;
  settle(): void;
};

export function createListenerGuard(onError?: ListenerErrorHandler | undefined): ListenerGuard {
  const errors: unknown[] = [];

  function report(error: unknown, source: ListenerErrorSource): void {
    if (onError) {
      try {
        onError(error, { source });
      } catch {
        // A failing error handler must not break the notification pass.
      }
    } else {
      errors.push(error);
    }
  }

  return {
    run(source, listener) {
      try {
        listener();
      } catch (error) {
        report(error, source);
      }
    },
    runWith(source, listener, arg) {
      try {
        listener(arg);
      } catch (error) {
        report(error, source);
      }
    },
    settle() {
      if (errors.length === 0) {
        return;
      }

      const captured = errors.splice(0);

      if (captured.length === 1) {
        throw captured[0];
      }

      throw new AggregateError(captured, "Multiple grid listeners threw.");
    },
  };
}
