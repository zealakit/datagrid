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
