import { useSyncExternalStore } from "react";

type CellErrorKey = string;

export type CellErrorStore = {
  readonly setCellError: (
    rowId: string | number,
    columnId: string,
    message: string | null,
  ) => void;
  readonly getCellError: (rowId: string | number, columnId: string) => string | undefined;
  readonly useCellError: (rowId: string | number, columnId: string) => string | undefined;
};

/** Per-demo store so examples on the same page do not share error state. */
export function createCellErrorStore(scope: string): CellErrorStore {
  const errors = new Map<CellErrorKey, string>();
  const listeners = new Set<() => void>();
  let version = 0;

  function emit(): void {
    version += 1;
    for (const listener of listeners) {
      listener();
    }
  }

  function key(rowId: string | number, columnId: string): CellErrorKey {
    return `${scope}:${String(rowId)}:${columnId}`;
  }

  function setCellError(
    rowId: string | number,
    columnId: string,
    message: string | null,
  ): void {
    const errorKey = key(rowId, columnId);
    if (message == null || message === "") {
      if (!errors.has(errorKey)) {
        return;
      }
      errors.delete(errorKey);
      emit();
      return;
    }
    if (errors.get(errorKey) === message) {
      return;
    }
    errors.set(errorKey, message);
    emit();
  }

  function getCellError(rowId: string | number, columnId: string): string | undefined {
    return errors.get(key(rowId, columnId));
  }

  function subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  function useCellError(rowId: string | number, columnId: string): string | undefined {
    const snapshot = useSyncExternalStore(
      subscribe,
      () => {
        const message = errors.get(key(rowId, columnId));
        return message == null ? `${version}:` : `${version}:${message}`;
      },
      () => `${version}:`,
    );
    const separator = snapshot.indexOf(":");
    const message = snapshot.slice(separator + 1);
    return message === "" ? undefined : message;
  }

  return { setCellError, getCellError, useCellError };
}
