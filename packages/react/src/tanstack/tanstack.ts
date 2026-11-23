import { fromTanStackTable as fromTanStackTableRuntime } from "@zealakit/datagrid-dom/tanstack/bind";
import type {
  TanStackGridBinding,
  TanStackGridOptions,
  TanStackTableLike,
} from "@zealakit/datagrid-dom/tanstack/bind";

export type { TanStackGridBinding, TanStackGridOptions, TanStackTableLike };

/**
 * Creates a grid whose rows and columns follow a TanStack Table (TanStack owns sort/filter/group/paginate;
 * the grid adds editing, range, clipboard, history and focus). Call `sync()` after every table state
 * change, for example from an effect on the table's row model.
 */
export function fromTanStackTable<TData extends object>(
  table: TanStackTableLike<TData>,
  options?: TanStackGridOptions<TData>,
): TanStackGridBinding<TData> {
  return fromTanStackTableRuntime(table, options);
}
