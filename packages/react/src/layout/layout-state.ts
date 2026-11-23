import { sanitizeLayoutState } from "@zealakit/datagrid-core/serialization";
import type {
  DataGrid,
  DataGridLayoutJson,
  DataGridLayoutOptions,
  DataGridLayoutSection,
  DataGridLayoutState,
  DataGridSetLayoutResult,
} from "../types/index.js";

const DEFAULT_SECTIONS: readonly DataGridLayoutSection[] = [
  "columns",
  "widths",
  "sorting",
  "filters",
  "grouping",
  "expanded",
  "pagination",
];

type AnyGrid = DataGrid<unknown, unknown, unknown>;
type Api<T> = { readonly api: T } | undefined;

type ColumnsApi = {
  getColumnView(): {
    order: readonly unknown[];
    hidden: ReadonlySet<unknown>;
    pinned: { left: readonly unknown[]; right: readonly unknown[] };
  };
  setColumnView(view: {
    order: readonly unknown[];
    hidden: ReadonlySet<unknown>;
    pinned: { left: readonly unknown[]; right: readonly unknown[] };
  }): void;
};
type SortingApi = {
  getSorting(): readonly { columnId: unknown; direction: "asc" | "desc" }[];
  setSorting(model: readonly { columnId: unknown; direction: "asc" | "desc" }[]): void;
};
type FilteringApi = {
  getFilters(): { columns: readonly { columnId: unknown; value: unknown }[]; global?: unknown };
  setFilters(model: {
    columns: readonly { columnId: unknown; value: unknown }[];
    global?: unknown;
  }): void;
};
type GroupingApi = {
  getGrouping(): readonly unknown[];
  setGrouping(columns: readonly unknown[]): void;
};
type TreeApi = {
  getTreeState(): { expanded: ReadonlySet<unknown> | "all" };
  setExpanded(rowId: unknown, expanded: boolean): void;
  expandAll(): void;
  collapseAll(): void;
};
type PaginationApi = {
  getPaginationState(): { pageSize: number };
  setPageSize(size: number): void;
};

function api<T>(grid: AnyGrid, name: string): T | undefined {
  return (grid.getModule(name) as Api<T>)?.api;
}

function toJson(value: unknown, depth = 0): DataGridLayoutJson | undefined {
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return value;
  }

  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }

  if (depth > 5) {
    return undefined;
  }

  if (Array.isArray(value)) {
    return value.flatMap((item) => {
      const json = toJson(item, depth + 1);

      return json === undefined ? [] : [json];
    });
  }

  if (
    typeof value === "object" &&
    value !== null &&
    Object.getPrototypeOf(value) === Object.prototype
  ) {
    const result: Record<string, DataGridLayoutJson> = {};

    for (const [key, item] of Object.entries(value)) {
      const json = toJson(item, depth + 1);

      if (json !== undefined) {
        result[key] = json;
      }
    }

    return result;
  }

  return undefined;
}

function sections(options: DataGridLayoutOptions | undefined): ReadonlySet<DataGridLayoutSection> {
  return new Set(options?.include ?? DEFAULT_SECTIONS);
}

/** A JSON-safe snapshot of the layout the installed modules and sizing currently hold. */
export function getDataGridLayoutState<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  options?: DataGridLayoutOptions,
): DataGridLayoutState {
  const any = grid as unknown as AnyGrid;
  const serialize = options?.serializeId ?? String;
  const include = sections(options);
  const state: { -readonly [K in keyof DataGridLayoutState]: DataGridLayoutState[K] } = {
    version: 1,
  };
  const sizing = any.getSizingState();

  const columns = api<ColumnsApi>(any, "columns");

  if (include.has("columns") && columns) {
    const view = columns.getColumnView();
    const order = view.order.map(serialize);
    const rank = new Map(order.map((id, index) => [id, index]));

    state.columnView = {
      order,
      hidden: [...view.hidden]
        .map(serialize)
        .sort((a, b) => (rank.get(a) ?? 0) - (rank.get(b) ?? 0)),
      pinned: { left: view.pinned.left.map(serialize), right: view.pinned.right.map(serialize) },
    };
  }

  if (include.has("widths")) {
    state.columnWidths = Object.fromEntries(
      [...sizing.columnWidths].map(([id, width]) => [serialize(id), width]),
    );
  }

  if (include.has("rowHeights")) {
    state.rowHeights = Object.fromEntries(
      [...sizing.rowHeights].map(([id, height]) => [serialize(id), height]),
    );
  }

  const sort = api<SortingApi>(any, "sorting");

  if (include.has("sorting") && sort) {
    state.sorting = sort.getSorting().map((item) => ({
      columnId: serialize(item.columnId),
      direction: item.direction,
    }));
  }

  const filter = api<FilteringApi>(any, "filtering");

  if (include.has("filters") && filter) {
    const model = filter.getFilters();
    const global = toJson(model.global);

    state.filters = {
      columns: model.columns.flatMap((item) => {
        const value = toJson(item.value);

        return value === undefined ? [] : [{ columnId: serialize(item.columnId), value }];
      }),
      ...(global !== undefined ? { global } : {}),
    };
  }

  const group = api<GroupingApi>(any, "grouping");

  if (include.has("grouping") && group) {
    state.grouping = group.getGrouping().map(serialize);
  }

  const tree = api<TreeApi>(any, "tree");

  if (include.has("expanded") && tree) {
    const expanded = tree.getTreeState().expanded;

    state.expanded = expanded === "all" ? "all" : [...expanded].map(serialize).sort();
  }

  const pagination = api<PaginationApi>(any, "pagination");

  if (include.has("pagination") && pagination) {
    state.pagination = { pageSize: pagination.getPaginationState().pageSize };
  }

  return state;
}

function same(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Applies a stored layout. The input is untrusted: it is validated first (never throws), unknown
 * columns/rows are dropped and reported, and only sections that differ from the current layout touch
 * the grid, so restoring what `getDataGridLayoutState` returned changes nothing and notifies nobody.
 * With `merge: false`, column widths absent from the stored state are reset.
 */
export function setDataGridLayoutState<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  input: unknown,
  options?: DataGridLayoutOptions & { readonly merge?: boolean },
): DataGridSetLayoutResult {
  const sanitized = sanitizeLayoutState(input);

  if (sanitized.status === "invalid") {
    return { status: "invalid", issues: sanitized.issues };
  }

  const any = grid as unknown as AnyGrid;
  const serialize = options?.serializeId ?? String;
  const include = sections(options);
  const merge = options?.merge !== false;
  const stored = sanitized.state;
  const dropped: string[] = [];
  let applied = false;

  const columnIds = new Map<string, unknown>();

  for (const column of any.getView().columns) {
    columnIds.set(serialize(column.id), column.id);
  }

  // Rows are known by the displayed IDs, the expanded tree rows and rows with a custom height.
  const rowIds = new Map<string, unknown>();
  const treeExpanded = api<TreeApi>(any, "tree")?.getTreeState().expanded;

  for (const rowId of [
    ...any.getView().rowIds,
    ...(treeExpanded && treeExpanded !== "all" ? treeExpanded : []),
    ...any.getSizingState().rowHeights.keys(),
  ]) {
    rowIds.set(serialize(rowId), rowId);
  }

  const column = (id: string, section: string): unknown => {
    if (!columnIds.has(id)) {
      dropped.push(`${section}:${id}`);

      return undefined;
    }

    return columnIds.get(id);
  };
  const row = (id: string, section: string): unknown => {
    const found = rowIds.has(id) ? rowIds.get(id) : options?.parseRowId?.(id);

    if (found === undefined) {
      dropped.push(`${section}:${id}`);
    }

    return found;
  };
  const missing = (section: string): void => {
    dropped.push(`${section}:module-missing`);
  };
  const known = <T>(ids: readonly string[], section: string): T[] =>
    ids.flatMap((id) => {
      const found = column(id, section);

      return found === undefined ? [] : [found as T];
    });

  const currentView = getDataGridLayoutState(grid, options);

  if (include.has("columns") && stored.columnView) {
    const columns = api<ColumnsApi>(any, "columns");

    if (!columns) {
      missing("columns");
    } else {
      const wanted = known<unknown>(stored.columnView.order, "columns");
      const current = columns.getColumnView();
      const order = [
        ...wanted,
        ...current.order.filter((id) => !wanted.some((item) => Object.is(item, id))),
      ];
      const hidden = new Set(known<unknown>(stored.columnView.hidden, "columns"));
      const pinned = {
        left: known<unknown>(stored.columnView.pinned.left, "columns"),
        right: known<unknown>(stored.columnView.pinned.right, "columns"),
      };
      const rank = new Map(order.map((id, index) => [serialize(id), index]));
      const candidate = {
        order: order.map(serialize),
        hidden: [...hidden].map(serialize).sort((a, b) => (rank.get(a) ?? 0) - (rank.get(b) ?? 0)),
        pinned: { left: pinned.left.map(serialize), right: pinned.right.map(serialize) },
      };

      if (!same(candidate, currentView.columnView)) {
        columns.setColumnView({ order, hidden, pinned });
        applied = true;
      }
    }
  }

  if (include.has("widths") && stored.columnWidths) {
    const current = any.getSizingState().columnWidths;
    const wanted = new Map<unknown, number>();

    for (const [id, width] of Object.entries(stored.columnWidths)) {
      const real = column(id, "widths");

      if (real !== undefined) {
        wanted.set(real, width);
      }
    }

    for (const [id, width] of wanted) {
      if (current.get(id) !== width) {
        any.setColumnWidth(id, width);
        applied = true;
      }
    }

    if (!merge) {
      for (const id of [...current.keys()]) {
        if (!wanted.has(id)) {
          any.resetColumnWidth(id);
          applied = true;
        }
      }
    }
  }

  if (include.has("rowHeights") && stored.rowHeights) {
    const current = any.getSizingState().rowHeights;

    for (const [id, height] of Object.entries(stored.rowHeights)) {
      const real = row(id, "rowHeights");

      if (real !== undefined && current.get(real) !== height) {
        any.setRowHeight(real, height);
        applied = true;
      }
    }
  }

  if (include.has("sorting") && stored.sorting) {
    const sort = api<SortingApi>(any, "sorting");

    if (!sort) {
      missing("sorting");
    } else {
      const model = stored.sorting.flatMap((item) => {
        const real = column(item.columnId, "sorting");

        return real === undefined ? [] : [{ columnId: real, direction: item.direction }];
      });

      if (
        !same(
          model.map((item) => [serialize(item.columnId), item.direction]),
          currentView.sorting?.map((item) => [item.columnId, item.direction]),
        )
      ) {
        sort.setSorting(model);
        applied = true;
      }
    }
  }

  if (include.has("filters") && stored.filters) {
    const filter = api<FilteringApi>(any, "filtering");

    if (!filter) {
      missing("filters");
    } else {
      const columns = stored.filters.columns.flatMap((item) => {
        const real = column(item.columnId, "filters");

        return real === undefined ? [] : [{ columnId: real, value: item.value as unknown }];
      });
      const model = {
        columns,
        ...(stored.filters.global !== undefined ? { global: stored.filters.global } : {}),
      };
      const candidate = {
        columns: columns.map((item) => ({ columnId: serialize(item.columnId), value: item.value })),
        ...(stored.filters.global !== undefined ? { global: stored.filters.global } : {}),
      };

      if (!same(candidate, currentView.filters)) {
        filter.setFilters(model);
        applied = true;
      }
    }
  }

  if (include.has("grouping") && stored.grouping) {
    const group = api<GroupingApi>(any, "grouping");

    if (!group) {
      missing("grouping");
    } else {
      const wanted = known<unknown>(stored.grouping, "grouping");

      if (!same(wanted.map(serialize), currentView.grouping)) {
        group.setGrouping(wanted);
        applied = true;
      }
    }
  }

  if (include.has("expanded") && stored.expanded !== undefined) {
    const tree = api<TreeApi>(any, "tree");

    if (!tree) {
      missing("expanded");
    } else if (stored.expanded === "all") {
      if (currentView.expanded !== "all") {
        tree.expandAll();
        applied = true;
      }
    } else {
      const wanted = stored.expanded.flatMap((id) => {
        const real = row(id, "expanded");

        return real === undefined ? [] : [real];
      });

      if (!same(wanted.map(serialize).sort(), currentView.expanded)) {
        tree.collapseAll();

        for (const id of wanted) {
          tree.setExpanded(id, true);
        }

        applied = true;
      }
    }
  }

  if (include.has("pagination") && stored.pagination) {
    const pagination = api<PaginationApi>(any, "pagination");

    if (!pagination) {
      missing("pagination");
    } else if (pagination.getPaginationState().pageSize !== stored.pagination.pageSize) {
      pagination.setPageSize(stored.pagination.pageSize);
      applied = true;
    }
  }

  return {
    status: applied ? "applied" : "unchanged",
    dropped: [...new Set(dropped)],
    issues: sanitized.issues,
  };
}
