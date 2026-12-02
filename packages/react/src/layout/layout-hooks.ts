import { useCallback, useEffect, useRef } from "react";
import { getDataGridLayoutState, setDataGridLayoutState } from "./layout-state.js";
import type {
  DataGrid,
  DataGridLayoutOptions,
  DataGridLayoutState,
  DataGridSetLayoutResult,
} from "../types/index.js";

const OBSERVED_MODULES = ["columns", "sorting", "filtering", "grouping", "tree", "pagination"];

export type DataGridLayoutStateHookOptions = DataGridLayoutOptions & {
  /** Called (debounced) with the new snapshot whenever the layout changed, for localStorage or a server. */
  readonly onChange?: (state: DataGridLayoutState) => void;
  /** Quiet period before `onChange`. Core notifies synchronously; the debounce lives here. Defaults to 250. */
  readonly debounceMs?: number;
};

/**
 * Watches the layout (column view, widths, sort/filter/group models, tree expansion, page size) and
 * reports changes through `onChange`. It never writes by itself and reports nothing for a restore that
 * changed nothing. `setState` validates untrusted input before applying it.
 */
export function useDataGridLayoutState<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  options: DataGridLayoutStateHookOptions = {},
): {
  readonly getState: () => DataGridLayoutState;
  readonly setState: (
    input: unknown,
    applyOptions?: { readonly merge?: boolean },
  ) => DataGridSetLayoutResult;
} {
  const optionsRef = useRef(options);

  optionsRef.current = options;

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let last = JSON.stringify(getDataGridLayoutState(grid, optionsRef.current));
    const flush = (): void => {
      timer = null;

      const state = getDataGridLayoutState(grid, optionsRef.current);
      const text = JSON.stringify(state);

      if (text !== last) {
        last = text;
        optionsRef.current.onChange?.(state);
      }
    };
    const schedule = (): void => {
      if (timer !== null) {
        clearTimeout(timer);
      }

      timer = setTimeout(flush, optionsRef.current.debounceMs ?? 250);
    };
    const unsubscribes = [grid.subscribeSizing(schedule)];

    for (const name of OBSERVED_MODULES) {
      const handle = grid.getModule(name);

      if (handle) {
        unsubscribes.push(handle.subscribe(schedule));
      }
    }

    return () => {
      if (timer !== null) {
        clearTimeout(timer);
      }

      for (const unsubscribe of unsubscribes) {
        unsubscribe();
      }
    };
  }, [grid]);

  const getState = useCallback(() => getDataGridLayoutState(grid, optionsRef.current), [grid]);
  const setState = useCallback(
    (input: unknown, applyOptions?: { readonly merge?: boolean }) =>
      setDataGridLayoutState(grid, input, { ...optionsRef.current, ...applyOptions }),
    [grid],
  );

  return { getState, setState };
}
