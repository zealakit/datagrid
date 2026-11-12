import type { ReactElement, ReactNode } from "react";
import { useCellError } from "../lib/cell-errors";

/**
 * Keeps a Zod/column validation message visible after outfocus by reading the
 * app-owned error map. Uses `.demo-editor__error` so shared demo CSS paints the
 * light-red cell background/border via `:has(...)`.
 */
export function PersistedErrorCell({
  rowId,
  columnId,
  children,
}: {
  readonly rowId: number;
  readonly columnId: string;
  readonly children: ReactNode;
}): ReactElement {
  const error = useCellError(rowId, columnId);

  return (
    <div className="demo-cell-body">
      <div className="demo-cell-body__value">{children}</div>
      {error ? (
        <span className="demo-editor__error" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}
