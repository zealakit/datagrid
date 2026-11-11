import type { CSSProperties, Ref } from "react";

function isStyle(value: unknown): value is CSSProperties {
  return typeof value === "object" && value !== null;
}

export function mergeClassNames(...values: readonly (string | undefined)[]): string | undefined {
  const merged = values
    .filter((value): value is string => typeof value === "string" && value.length > 0)
    .join(" ");

  return merged.length > 0 ? merged : undefined;
}

export function mergeStyles(
  ...values: readonly (CSSProperties | undefined)[]
): CSSProperties | undefined {
  const merged = Object.assign({}, ...values.filter(isStyle));

  return Object.keys(merged).length > 0 ? merged : undefined;
}

export function mergeRefs<T>(
  ...refs: readonly (Ref<T> | undefined)[]
): (instance: T | null) => void {
  return (instance) => {
    for (const ref of refs) {
      if (!ref) {
        continue;
      }

      if (typeof ref === "function") {
        ref(instance);
      } else {
        ref.current = instance;
      }
    }
  };
}

/**
 * Merges user element props into managed props. Managed keys are never
 * forwarded, while className and style compose. The managed value wins for
 * every protected key.
 */
export function mergeManagedProps(
  managed: Record<string, unknown>,
  user: Record<string, unknown> | undefined,
  protectedKeys: readonly string[],
): Record<string, unknown> {
  const safeUser = { ...(user ?? {}) };

  for (const key of protectedKeys) {
    delete safeUser[key];
  }

  const className = mergeClassNames(
    typeof managed.className === "string" ? managed.className : undefined,
    typeof safeUser.className === "string" ? safeUser.className : undefined,
  );
  const style = mergeStyles(
    isStyle(managed.style) ? managed.style : undefined,
    isStyle(safeUser.style) ? safeUser.style : undefined,
  );

  delete safeUser.className;
  delete safeUser.style;

  return {
    ...managed,
    ...safeUser,
    ...(className !== undefined ? { className } : {}),
    ...(style !== undefined ? { style } : {}),
  };
}

export function composeEventHandlers<TEvent extends { readonly defaultPrevented: boolean }>(
  user: ((event: TEvent) => void) | undefined,
  managed: ((event: TEvent) => void) | undefined,
): ((event: TEvent) => void) | undefined {
  if (!user) {
    return managed;
  }

  if (!managed) {
    return user;
  }

  return (event) => {
    user(event);

    if (!event.defaultPrevented) {
      managed(event);
    }
  };
}
