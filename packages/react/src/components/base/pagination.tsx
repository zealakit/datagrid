import { createContext, forwardRef, useContext, useMemo } from "react";
import type {
  ButtonHTMLAttributes,
  ChangeEvent,
  HTMLAttributes,
  KeyboardEvent,
  LiHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from "react";
import type { PaginationController } from "../../row-model/use-pagination.js";

const PaginationContext = createContext<PaginationController | null>(null);

function usePaginationContext(part: string): PaginationController {
  const ctx = useContext(PaginationContext);

  if (!ctx) {
    throw new Error(`<${part}> must be rendered inside <Pagination.Root>.`);
  }

  return ctx;
}

export type PaginationRootProps = HTMLAttributes<HTMLElement> & {
  readonly value: PaginationController;
};

/** Landmark wrapper providing pagination state/actions to compound children. */
export const PaginationRoot = forwardRef<HTMLElement, PaginationRootProps>(function PaginationRoot(
  { value, "aria-label": ariaLabel = "Pagination", children, ...rest },
  ref,
) {
  return (
    <PaginationContext.Provider value={value}>
      <nav {...rest} ref={ref} aria-label={ariaLabel} data-slot="pagination">
        {children}
      </nav>
    </PaginationContext.Provider>
  );
});
PaginationRoot.displayName = "Pagination.Root";

export type PaginationNavButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "disabled"> & {
  readonly disabled?: boolean;
};

function makeNavButton(
  displayName: string,
  slot: string,
  defaultLabel: string,
  isDisabled: (ctx: PaginationController) => boolean,
  onAction: (ctx: PaginationController) => void,
) {
  const NavButton = forwardRef<HTMLButtonElement, PaginationNavButtonProps>(function NavButton(
    {
      disabled: explicitDisabled,
      onClick,
      "aria-label": ariaLabel = defaultLabel,
      children,
      ...rest
    },
    ref,
  ) {
    const ctx = usePaginationContext(displayName);
    const disabled = explicitDisabled ?? isDisabled(ctx);

    return (
      <button
        {...rest}
        ref={ref}
        type="button"
        data-slot={slot}
        data-disabled={disabled ? "" : undefined}
        aria-label={ariaLabel}
        aria-disabled={disabled ? "true" : undefined}
        disabled={disabled}
        onClick={(event) => {
          onClick?.(event);

          if (!event.defaultPrevented && !disabled) {
            onAction(ctx);
          }
        }}
      >
        {children}
      </button>
    );
  });

  NavButton.displayName = displayName;

  return NavButton;
}

export const PaginationFirst = makeNavButton(
  "Pagination.First",
  "pagination-first",
  "First page",
  (ctx) => !ctx.canPrev,
  (ctx) => ctx.firstPage(),
);

export const PaginationPrev = makeNavButton(
  "Pagination.Prev",
  "pagination-prev",
  "Previous page",
  (ctx) => !ctx.canPrev,
  (ctx) => ctx.prevPage(),
);

export const PaginationNext = makeNavButton(
  "Pagination.Next",
  "pagination-next",
  "Next page",
  (ctx) => !ctx.canNext,
  (ctx) => ctx.nextPage(),
);

export const PaginationLast = makeNavButton(
  "Pagination.Last",
  "pagination-last",
  "Last page",
  (ctx) => !ctx.canNext,
  (ctx) => ctx.lastPage(),
);

export type PaginationListProps = HTMLAttributes<HTMLUListElement>;

/** List container adding ArrowLeft/ArrowRight/Home/End focus navigation across page items. */
export const PaginationList = forwardRef<HTMLUListElement, PaginationListProps>(
  function PaginationList({ onKeyDown, children, ...rest }, ref) {
    const handleKeyDown = (event: KeyboardEvent<HTMLUListElement>): void => {
      onKeyDown?.(event);

      if (event.defaultPrevented) {
        return;
      }

      if (
        event.key !== "ArrowLeft" &&
        event.key !== "ArrowRight" &&
        event.key !== "Home" &&
        event.key !== "End"
      ) {
        return;
      }

      const targetButton =
        event.target instanceof Element
          ? event.target.closest<HTMLButtonElement>('button[data-slot="pagination-item"]')
          : null;

      if (!targetButton || !event.currentTarget.contains(targetButton)) {
        return;
      }

      const buttons = Array.from(
        event.currentTarget.querySelectorAll<HTMLButtonElement>(
          'button[data-slot="pagination-item"]:not(:disabled)',
        ),
      );
      const current = buttons.indexOf(targetButton);

      if (current < 0 || buttons.length === 0) {
        return;
      }

      const isRtl =
        typeof getComputedStyle === "function"
          ? getComputedStyle(event.currentTarget).direction === "rtl"
          : event.currentTarget.closest("[dir]")?.getAttribute("dir") === "rtl";
      const step = event.key === "ArrowLeft" ? (isRtl ? 1 : -1) : isRtl ? -1 : 1;
      const nextIndex =
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? buttons.length - 1
            : (current + step + buttons.length) % buttons.length;

      event.preventDefault();
      buttons[nextIndex]?.focus();
    };

    return (
      <ul {...rest} ref={ref} data-slot="pagination-list" onKeyDown={handleKeyDown}>
        {children}
      </ul>
    );
  },
);
PaginationList.displayName = "Pagination.List";

export type PaginationItemProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "disabled"> & {
  /** 1-based page number represented by this button. */
  readonly page: number;
  readonly disabled?: boolean;
};

/** Single page button exposing `aria-current="page"`, `data-active`, and `data-disabled`. */
export const PaginationItem = forwardRef<HTMLButtonElement, PaginationItemProps>(
  function PaginationItem(
    { page, disabled = false, onClick, "aria-label": ariaLabel, children, ...rest },
    ref,
  ) {
    const ctx = usePaginationContext("Pagination.Item");
    const active = ctx.page === page;

    return (
      <li>
        <button
          {...rest}
          ref={ref}
          type="button"
          data-slot="pagination-item"
          data-active={active ? "" : undefined}
          data-disabled={disabled ? "" : undefined}
          aria-current={active ? "page" : undefined}
          aria-label={ariaLabel ?? `Page ${page}`}
          aria-disabled={disabled ? "true" : undefined}
          disabled={disabled}
          onClick={(event) => {
            onClick?.(event);

            if (!event.defaultPrevented && !disabled && !active) {
              ctx.setPage(page);
            }
          }}
        >
          {children ?? page}
        </button>
      </li>
    );
  },
);
PaginationItem.displayName = "Pagination.Item";

export type PaginationEllipsisProps = LiHTMLAttributes<HTMLLIElement>;

/** Decorative gap marker inside `<Pagination.List>`. */
export const PaginationEllipsis = forwardRef<HTMLLIElement, PaginationEllipsisProps>(
  function PaginationEllipsis({ children = "…", ...rest }, ref) {
    return (
      <li {...rest} ref={ref} aria-hidden="true" data-slot="pagination-ellipsis">
        {children}
      </li>
    );
  },
);
PaginationEllipsis.displayName = "Pagination.Ellipsis";

export type PaginationPageSizeProps = Omit<
  SelectHTMLAttributes<HTMLSelectElement>,
  "value" | "onChange"
> & {
  readonly options?: readonly number[];
  readonly onChange?: (event: ChangeEvent<HTMLSelectElement>) => void;
};

const DEFAULT_PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;

function normalizePageSizeOptions(options: readonly number[], current: number): readonly number[] {
  const unique = new Set<number>();

  for (const option of options) {
    if (Number.isFinite(option) && option >= 1) {
      unique.add(Math.floor(option));
    }
  }

  if (Number.isFinite(current) && current >= 1 && !unique.has(current)) {
    unique.add(current);
    return Array.from(unique).sort((a, b) => a - b);
  }

  return Array.from(unique);
}

/** Unstyled `<select>` wired to `ctx.pageSize` and `ctx.setPageSize`. */
export const PaginationPageSize = forwardRef<HTMLSelectElement, PaginationPageSizeProps>(
  function PaginationPageSize(
    {
      options = DEFAULT_PAGE_SIZE_OPTIONS,
      onChange,
      "aria-label": ariaLabel = "Rows per page",
      ...rest
    },
    ref,
  ) {
    const ctx = usePaginationContext("Pagination.PageSize");
    const normalizedOptions = useMemo(
      () => normalizePageSizeOptions(options, ctx.pageSize),
      [options, ctx.pageSize],
    );

    return (
      <select
        {...rest}
        ref={ref}
        data-slot="pagination-page-size"
        data-disabled={rest.disabled ? "" : undefined}
        aria-label={ariaLabel}
        value={ctx.pageSize}
        onChange={(event) => {
          onChange?.(event);

          if (!event.defaultPrevented) {
            ctx.setPageSize(Number(event.target.value));
          }
        }}
      >
        {normalizedOptions.map((size) => (
          <option key={size} value={size}>
            {size}
          </option>
        ))}
      </select>
    );
  },
);
PaginationPageSize.displayName = "Pagination.PageSize";

export type PaginationSummaryProps = Omit<HTMLAttributes<HTMLSpanElement>, "children"> & {
  readonly children?: (snapshot: PaginationController) => ReactNode;
};

/** Range summary text (defaults to `"Showing X–Y of Z"`, or `"0 of 0"` when empty). */
export const PaginationSummary = forwardRef<HTMLSpanElement, PaginationSummaryProps>(
  function PaginationSummary({ children, ...rest }, ref) {
    const ctx = usePaginationContext("Pagination.Summary");
    const text =
      ctx.totalItems === 0
        ? "0 of 0"
        : `Showing ${ctx.startIndex + 1}–${ctx.endIndex} of ${ctx.totalItems}`;

    return (
      <span {...rest} ref={ref} data-slot="pagination-summary">
        {children ? children(ctx) : text}
      </span>
    );
  },
);
PaginationSummary.displayName = "Pagination.Summary";

export const Pagination = {
  Root: PaginationRoot,
  First: PaginationFirst,
  Prev: PaginationPrev,
  Next: PaginationNext,
  Last: PaginationLast,
  List: PaginationList,
  Item: PaginationItem,
  Ellipsis: PaginationEllipsis,
  PageSize: PaginationPageSize,
  Summary: PaginationSummary,
};
