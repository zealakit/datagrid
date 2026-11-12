import { useLayoutEffect, useState } from "react";
import type { CSSProperties, ReactElement, RefObject } from "react";
import { useDataGridResizeSession } from "@zealakit/datagrid-react";
import type { DataGrid } from "@zealakit/datagrid-react";

type ResizeGuideProps<TRow, TRowId, TColumnId> = {
  readonly grid: DataGrid<TRow, TRowId, TColumnId> | null;
  readonly containerRef: RefObject<HTMLElement | null>;
};

type ColumnGuideGeometry = {
  readonly kind: "column";
  readonly left: number;
  readonly height: number;
};

type RowGuideGeometry = {
  readonly kind: "row";
  readonly top: number;
  readonly width: number;
};

type GuideGeometry = ColumnGuideGeometry | RowGuideGeometry;

/**
 * Full-span resize guide. The library owns resize math; this overlay paints a
 * continuous 1px line across the scroll container while a drag is active.
 */
export function ColumnResizeGuide<TRow, TRowId, TColumnId>({
  grid,
  containerRef,
}: ResizeGuideProps<TRow, TRowId, TColumnId>): ReactElement | null {
  if (!grid) {
    return null;
  }

  return <ActiveResizeGuide grid={grid} containerRef={containerRef} />;
}

function ActiveResizeGuide<TRow, TRowId, TColumnId>({
  grid,
  containerRef,
}: {
  readonly grid: DataGrid<TRow, TRowId, TColumnId>;
  readonly containerRef: RefObject<HTMLElement | null>;
}): ReactElement | null {
  const session = useDataGridResizeSession(grid);
  const [geometry, setGeometry] = useState<GuideGeometry | null>(null);

  useLayoutEffect(() => {
    const container = containerRef.current;

    if (!container || !session) {
      setGeometry(null);
      return;
    }

    const measure = () => {
      if (session.axis === "column") {
        const handle = container.querySelector(
          '[data-resizing="true"][aria-orientation="vertical"]',
        );

        if (!(handle instanceof HTMLElement)) {
          setGeometry(null);
          return;
        }

        const containerRect = container.getBoundingClientRect();
        const handleRect = handle.getBoundingClientRect();

        setGeometry({
          kind: "column",
          left: handleRect.right - containerRect.left + container.scrollLeft - 1,
          height: Math.max(container.scrollHeight, container.clientHeight),
        });
        return;
      }

      const handle = container.querySelector(
        '[data-resizing="true"][aria-orientation="horizontal"]',
      );

      if (!(handle instanceof HTMLElement)) {
        setGeometry(null);
        return;
      }

      const containerRect = container.getBoundingClientRect();
      const handleRect = handle.getBoundingClientRect();

      setGeometry({
        kind: "row",
        top: handleRect.bottom - containerRect.top + container.scrollTop - 1,
        width: Math.max(container.scrollWidth, container.clientWidth),
      });
    };

    measure();
    container.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);

    return () => {
      container.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, [containerRef, session]);

  if (!geometry || !session) {
    return null;
  }

  if (geometry.kind === "column") {
    const style = {
      left: geometry.left,
      height: geometry.height,
    } satisfies CSSProperties;

    return <div className="uc-column-resize-guide" style={style} aria-hidden="true" />;
  }

  const style = {
    top: geometry.top,
    width: geometry.width,
  } satisfies CSSProperties;

  return <div className="uc-row-resize-guide" style={style} aria-hidden="true" />;
}
