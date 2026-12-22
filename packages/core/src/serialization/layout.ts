/**
 * Layout state is untrusted input (it can come from storage, a URL or a server). `sanitizeLayoutState`
 * validates and normalizes it without ever throwing: types and ranges are checked, sizes are capped,
 * prototype-polluting keys are dropped and bad sections are reported as issues instead of applied.
 * IDs are strings here; the adapter maps them to the grid's real column/row IDs.
 */
export const LAYOUT_STATE_VERSION = 1;

export type LayoutJson =
  | string
  | number
  | boolean
  | null
  | readonly LayoutJson[]
  | { readonly [key: string]: LayoutJson };

export type LayoutState = {
  readonly version: 1;
  readonly columnView?: {
    readonly order: readonly string[];
    readonly hidden: readonly string[];
    readonly pinned: { readonly left: readonly string[]; readonly right: readonly string[] };
  };
  readonly columnWidths?: Readonly<Record<string, number>>;
  readonly rowHeights?: Readonly<Record<string, number>>;
  readonly sorting?: readonly { readonly columnId: string; readonly direction: "asc" | "desc" }[];
  readonly filters?: {
    readonly columns: readonly { readonly columnId: string; readonly value: LayoutJson }[];
    readonly global?: LayoutJson;
  };
  readonly grouping?: readonly string[];
  /** Expanded tree rows, or `"all"`. */
  readonly expanded?: readonly string[] | "all";
  readonly pagination?: { readonly pageSize: number };
};

export type LayoutIssue = { readonly path: string; readonly message: string };

export type LayoutLimits = {
  readonly maxItems: number;
  readonly maxIdLength: number;
  readonly maxSize: number;
  readonly maxJsonDepth: number;
  readonly maxJsonLength: number;
};

export const DEFAULT_LAYOUT_LIMITS: LayoutLimits = Object.freeze({
  maxItems: 10_000,
  maxIdLength: 1024,
  maxSize: 100_000,
  maxJsonDepth: 6,
  maxJsonLength: 10_000,
});

const BANNED_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const MAX_JSON_NODES = 10_000;

type Context = {
  readonly limits: LayoutLimits;
  readonly issues: LayoutIssue[];
  remainingNodes: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function note(context: Context, path: string, message: string): void {
  if (context.issues.length < 100) {
    context.issues.push({ path, message });
  }
}

function idOf(value: unknown, context: Context, path: string): string | null {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    value.length > context.limits.maxIdLength
  ) {
    note(context, path, "Expected a non-empty string ID within the length limit.");

    return null;
  }

  return BANNED_KEYS.has(value) ? null : value;
}

function idList(value: unknown, context: Context, path: string): string[] | null {
  if (!Array.isArray(value)) {
    note(context, path, "Expected an array.");

    return null;
  }

  if (value.length > context.limits.maxItems) {
    note(context, path, "Too many items.");

    return null;
  }

  const seen = new Set<string>();

  for (let index = 0; index < value.length; index += 1) {
    const id = idOf(value[index], context, `${path}[${index}]`);

    if (id !== null) {
      seen.add(id);
    }
  }

  return [...seen];
}

function sizeRecord(value: unknown, context: Context, path: string): Record<string, number> | null {
  if (!isRecord(value)) {
    note(context, path, "Expected an object.");

    return null;
  }

  const entries = Object.entries(value);

  if (entries.length > context.limits.maxItems) {
    note(context, path, "Too many entries.");

    return null;
  }

  const result: Record<string, number> = Object.create(null);

  for (const [key, size] of entries) {
    if (BANNED_KEYS.has(key) || key.length > context.limits.maxIdLength) {
      continue;
    }

    if (
      typeof size !== "number" ||
      !Number.isFinite(size) ||
      size <= 0 ||
      size > context.limits.maxSize
    ) {
      note(context, `${path}.${key}`, "Expected a finite number in (0, maxSize].");
      continue;
    }

    result[key] = size;
  }

  return result;
}

function jsonValue(
  value: unknown,
  context: Context,
  path: string,
  depth = 0,
): LayoutJson | undefined {
  context.remainingNodes -= 1;
  if (context.remainingNodes < 0) {
    note(context, path, "Value exceeds maximum node budget.");

    return undefined;
  }

  if (value === null || typeof value === "boolean") {
    return value;
  }

  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }

  if (typeof value === "string") {
    return value.length <= context.limits.maxJsonLength ? value : undefined;
  }

  if (depth >= context.limits.maxJsonDepth) {
    note(context, path, "Value is nested too deeply.");

    return undefined;
  }

  if (Array.isArray(value)) {
    if (value.length > context.limits.maxItems) {
      return undefined;
    }

    const items: LayoutJson[] = [];

    for (const item of value) {
      const parsed = jsonValue(item, context, path, depth + 1);

      if (parsed !== undefined) {
        items.push(parsed);
      }
    }

    return items;
  }

  if (isRecord(value)) {
    const result: Record<string, LayoutJson> = Object.create(null);
    const entries = Object.entries(value);

    if (entries.length > context.limits.maxItems) {
      return undefined;
    }

    for (const [key, item] of entries) {
      const parsed = BANNED_KEYS.has(key)
        ? undefined
        : jsonValue(item, context, `${path}.${key}`, depth + 1);

      if (parsed !== undefined) {
        result[key] = parsed;
      }
    }

    return result;
  }

  return undefined;
}

function sanitizeSections(input: Record<string, unknown>, context: Context): LayoutState {
  const { limits } = context;
  const state: { -readonly [K in keyof LayoutState]: LayoutState[K] } = { version: 1 };

  if (input.columnView !== undefined) {
    const view = input.columnView;

    if (!isRecord(view)) {
      note(context, "columnView", "Expected an object.");
    } else {
      const order = idList(view.order ?? [], context, "columnView.order");
      const hidden = idList(view.hidden ?? [], context, "columnView.hidden");
      const pinned = isRecord(view.pinned) ? view.pinned : {};
      const left = idList(pinned.left ?? [], context, "columnView.pinned.left");
      const right = idList(pinned.right ?? [], context, "columnView.pinned.right");

      if (order && hidden && left && right) {
        state.columnView = { order, hidden, pinned: { left, right } };
      }
    }
  }

  if (input.columnWidths !== undefined) {
    const widths = sizeRecord(input.columnWidths, context, "columnWidths");

    if (widths) {
      state.columnWidths = widths;
    }
  }

  if (input.rowHeights !== undefined) {
    const heights = sizeRecord(input.rowHeights, context, "rowHeights");

    if (heights) {
      state.rowHeights = heights;
    }
  }

  if (input.sorting !== undefined) {
    if (!Array.isArray(input.sorting) || input.sorting.length > limits.maxItems) {
      note(context, "sorting", "Expected a short array.");
    } else {
      const items: { columnId: string; direction: "asc" | "desc" }[] = [];
      const seenSorting = new Set<string>();

      input.sorting.forEach((item, index) => {
        const columnId = isRecord(item)
          ? idOf(item.columnId, context, `sorting[${index}].columnId`)
          : null;

        if (
          columnId !== null &&
          isRecord(item) &&
          (item.direction === "asc" || item.direction === "desc")
        ) {
          if (!seenSorting.has(columnId)) {
            seenSorting.add(columnId);
            items.push({ columnId, direction: item.direction });
          }
        } else {
          note(context, `sorting[${index}]`, "Expected { columnId, direction: 'asc' | 'desc' }.");
        }
      });
      state.sorting = items;
    }
  }

  if (input.filters !== undefined) {
    const filters = input.filters;

    if (
      !isRecord(filters) ||
      !Array.isArray(filters.columns) ||
      filters.columns.length > limits.maxItems
    ) {
      note(context, "filters", "Expected { columns: [...], global? }.");
    } else {
      const columns: { columnId: string; value: LayoutJson }[] = [];
      const seenFilterColumns = new Set<string>();

      filters.columns.forEach((item, index) => {
        const columnId = isRecord(item)
          ? idOf(item.columnId, context, `filters.columns[${index}].columnId`)
          : null;
        const value = isRecord(item)
          ? jsonValue(item.value, context, `filters.columns[${index}].value`)
          : undefined;

        if (columnId !== null && value !== undefined && !seenFilterColumns.has(columnId)) {
          seenFilterColumns.add(columnId);
          columns.push({ columnId, value });
        }
      });

      const global =
        filters.global === undefined
          ? undefined
          : jsonValue(filters.global, context, "filters.global");

      state.filters = { columns, ...(global !== undefined ? { global } : {}) };
    }
  }

  if (input.grouping !== undefined) {
    const grouping = idList(input.grouping, context, "grouping");

    if (grouping) {
      state.grouping = grouping;
    }
  }

  if (input.expanded !== undefined) {
    if (input.expanded === "all") {
      state.expanded = "all";
    } else {
      const expanded = idList(input.expanded, context, "expanded");

      if (expanded) {
        state.expanded = expanded;
      }
    }
  }

  if (input.pagination !== undefined) {
    const pagination = input.pagination;
    const size = isRecord(pagination) ? pagination.pageSize : undefined;

    if (typeof size === "number" && Number.isInteger(size) && size >= 1 && size <= limits.maxSize) {
      state.pagination = { pageSize: size };
    } else {
      note(context, "pagination.pageSize", "Expected an integer in [1, maxSize].");
    }
  }

  return state;
}

/** Brings older layouts forward. Only version 1 exists; unknown versions are rejected by the caller. */
export function migrateLayout(input: Record<string, unknown>): Record<string, unknown> | null {
  return input.version === LAYOUT_STATE_VERSION ? input : null;
}

export type SanitizeLayoutResult =
  | { readonly status: "ok"; readonly state: LayoutState; readonly issues: readonly LayoutIssue[] }
  | { readonly status: "invalid"; readonly issues: readonly LayoutIssue[] };

/** Never throws, whatever the input (hostile getters, cycles, huge arrays included). */
export function sanitizeLayoutState(
  input: unknown,
  limits: Partial<LayoutLimits> = {},
): SanitizeLayoutResult {
  const context: Context = {
    limits: { ...DEFAULT_LAYOUT_LIMITS, ...limits },
    issues: [],
    remainingNodes: MAX_JSON_NODES,
  };

  try {
    if (!isRecord(input)) {
      note(context, "", "Layout state must be an object.");

      return { status: "invalid", issues: context.issues };
    }

    const migrated = migrateLayout(input);

    if (migrated === null) {
      note(context, "version", `Unsupported layout version (expected ${LAYOUT_STATE_VERSION}).`);

      return { status: "invalid", issues: context.issues };
    }

    return { status: "ok", state: sanitizeSections(migrated, context), issues: context.issues };
  } catch {
    note(context, "", "Layout state could not be read.");

    return { status: "invalid", issues: context.issues };
  }
}
