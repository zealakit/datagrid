// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { createRef, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createDataGrid,
  DataGrid,
  pagination,
  Pagination,
  toPaginationController,
  usePagination,
} from "../src/index.js";

afterEach(cleanup);

describe("usePagination", () => {
  it("manages uncontrolled navigation, clamping, and slicing", () => {
    const items = Array.from({ length: 25 }, (_, i) => `item-${i + 1}`);
    const { result, rerender } = renderHook(
      ({ totalItems }) => usePagination({ totalItems, defaultPage: 1, defaultPageSize: 10 }),
      { initialProps: { totalItems: 25 } },
    );

    expect(result.current.page).toBe(1);
    expect(result.current.totalPages).toBe(3);
    expect(result.current.canPrev).toBe(false);
    expect(result.current.canNext).toBe(true);
    expect(result.current.slice(items)).toEqual(items.slice(0, 10));

    act(() => result.current.lastPage());
    expect(result.current.page).toBe(3);
    expect(result.current.canNext).toBe(false);
    expect(result.current.slice(items)).toEqual(items.slice(20, 25));

    // Clamps when totalItems shrinks below current page.
    rerender({ totalItems: 12 });
    expect(result.current.page).toBe(2);
    expect(result.current.totalPages).toBe(2);
    expect(result.current.startIndex).toBe(10);
    expect(result.current.endIndex).toBe(12);

    // Clamps empty datasets cleanly to page 1.
    rerender({ totalItems: 0 });
    expect(result.current.page).toBe(1);
    expect(result.current.totalPages).toBe(1);
    expect(result.current.canPrev).toBe(false);
    expect(result.current.canNext).toBe(false);

    // Growing totalItems back keeps the clamped uncontrolled page instead of jumping back to 3.
    rerender({ totalItems: 50 });
    expect(result.current.page).toBe(1);
    expect(result.current.totalPages).toBe(5);
  });

  it("supports chained same-tick uncontrolled navigation", () => {
    const { result } = renderHook(() =>
      usePagination({ totalItems: 100, defaultPage: 1, defaultPageSize: 10 }),
    );

    act(() => {
      result.current.nextPage();
      result.current.nextPage();
    });
    expect(result.current.page).toBe(3);
  });

  it("supports controlled mode without mutating internal state", () => {
    const onPageChange = vi.fn();
    const onPageSizeChange = vi.fn();
    const { result } = renderHook(() =>
      usePagination({
        page: 2,
        pageSize: 10,
        totalItems: 100,
        onPageChange,
        onPageSizeChange,
      }),
    );

    act(() => result.current.nextPage());
    expect(onPageChange).toHaveBeenCalledWith(3);
    expect(result.current.page).toBe(2);

    act(() => result.current.setPageSize(25));
    expect(onPageSizeChange).toHaveBeenCalledWith(25);
    expect(onPageChange).toHaveBeenCalledWith(1);
    expect(result.current.pageSize).toBe(10);
  });

  it("resets to page 1 by default on pageSize change and preserves when configured", () => {
    const firstMode = renderHook(() =>
      usePagination({ totalItems: 100, defaultPage: 3, defaultPageSize: 10 }),
    );

    act(() => firstMode.result.current.setPageSize(25));
    expect(firstMode.result.current.page).toBe(1);

    const preserveMode = renderHook(() =>
      usePagination({
        totalItems: 100,
        defaultPage: 3,
        defaultPageSize: 10,
        pageSizeReset: "preserve",
      }),
    );

    // startIndex was 20 -> Math.floor(20 / 25) + 1 === 1; try page 4 (startIndex 30) -> page 2.
    act(() => preserveMode.result.current.setPage(4));
    act(() => preserveMode.result.current.setPageSize(25));
    expect(preserveMode.result.current.page).toBe(2);
  });
});

function PagerHarness({ totalItems = 100 }: { readonly totalItems?: number }) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const pager = usePagination({
    page,
    pageSize,
    totalItems,
    onPageChange: setPage,
    onPageSizeChange: setPageSize,
  });

  return (
    <Pagination.Root value={pager} aria-label="Results pages" className="custom-nav">
      <Pagination.First>First</Pagination.First>
      <Pagination.Prev>Prev</Pagination.Prev>
      <Pagination.List>
        {pager.pageRange.map((entry, idx) =>
          entry === "ellipsis" ? (
            <Pagination.Ellipsis
              key={pager.pageRange[idx - 1] === 1 ? "ellipsis-start" : "ellipsis-end"}
            />
          ) : (
            <Pagination.Item key={entry} page={entry} />
          ),
        )}
      </Pagination.List>
      <Pagination.Next>Next</Pagination.Next>
      <Pagination.Last>Last</Pagination.Last>
      <Pagination.PageSize options={[10, 25, 50]} />
      <Pagination.Summary />
    </Pagination.Root>
  );
}

describe("Pagination primitives", () => {
  it("exposes ARIA semantics, data attributes, and keyboard navigation", () => {
    render(<PagerHarness />);

    const nav = screen.getByRole("navigation", { name: "Results pages" });

    expect(nav.getAttribute("data-slot")).toBe("pagination");
    expect(nav.className).toBe("custom-nav");
    expect(screen.getByRole("button", { name: "First page" }).getAttribute("aria-disabled")).toBe(
      "true",
    );
    expect(screen.getByRole("button", { name: "First page" }).hasAttribute("data-disabled")).toBe(
      true,
    );
    expect(screen.getByRole("button", { name: "Page 1" }).getAttribute("aria-current")).toBe(
      "page",
    );
    expect(screen.getByRole("button", { name: "Page 1" }).hasAttribute("data-active")).toBe(true);
    expect(screen.getByText("Showing 1–10 of 100")).toBeTruthy();

    // Keyboard navigation across page buttons.
    const page1 = screen.getByRole("button", { name: "Page 1" });
    const page2 = screen.getByRole("button", { name: "Page 2" });
    const page10 = screen.getByRole("button", { name: "Page 10" });

    page1.focus();
    fireEvent.keyDown(page1, { key: "ArrowRight" });
    expect(document.activeElement).toBe(page2);
    fireEvent.keyDown(page2, { key: "End" });
    expect(document.activeElement).toBe(page10);
    fireEvent.keyDown(page10, { key: "Home" });
    expect(document.activeElement).toBe(page1);

    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByRole("button", { name: "Page 2" }).getAttribute("aria-current")).toBe(
      "page",
    );
    expect(screen.getByText("Showing 11–20 of 100")).toBeTruthy();

    fireEvent.change(screen.getByRole("combobox", { name: "Rows per page" }), {
      target: { value: "25" },
    });
    expect(screen.getByText("Showing 1–25 of 100")).toBeTruthy();
  });

  it("renders empty summary state cleanly", () => {
    render(<PagerHarness totalItems={0} />);
    expect(screen.getByText("0 of 0")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Next page" }).getAttribute("aria-disabled")).toBe(
      "true",
    );
  });

  it("forwards refs, handles nested item children, and keeps out-of-list pageSize selectable", () => {
    const navRef = createRef<HTMLElement>();
    const prevRef = createRef<HTMLButtonElement>();
    const setPage = vi.fn();
    const ctrl = {
      page: 1,
      pageSize: 15,
      totalItems: 60,
      totalPages: 4,
      startIndex: 0,
      endIndex: 15,
      canPrev: false,
      canNext: true,
      pageRange: [1, 2, 3, 4] as const,
      setPage,
      setPageSize: vi.fn(),
      nextPage: vi.fn(),
      prevPage: vi.fn(),
      firstPage: vi.fn(),
      lastPage: vi.fn(),
    };

    render(
      <Pagination.Root ref={navRef} value={ctrl} aria-label="Ref pager">
        <Pagination.Prev ref={prevRef}>Prev</Pagination.Prev>
        <Pagination.List>
          <Pagination.Item page={1}>
            <span>One</span>
          </Pagination.Item>
          <Pagination.Item page={2}>
            <span>Two</span>
          </Pagination.Item>
        </Pagination.List>
        <Pagination.PageSize options={[10, 25, 50]} />
      </Pagination.Root>,
    );

    expect(navRef.current?.tagName).toBe("NAV");
    expect(prevRef.current?.tagName).toBe("BUTTON");

    // Clicking active page is a no-op.
    fireEvent.click(screen.getByRole("button", { name: "Page 1" }));
    expect(setPage).not.toHaveBeenCalled();

    // ArrowRight dispatched from nested <span> still moves focus to page 2 button.
    fireEvent.keyDown(screen.getByText("One"), { key: "ArrowRight" });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Page 2" }));

    // Current pageSize (15) is included in options sorted ascending.
    const select = screen.getByRole("combobox", { name: "Rows per page" }) as HTMLSelectElement;
    expect(select.value).toBe("15");
    expect(Array.from(select.options).map((o) => o.value)).toEqual(["10", "15", "25", "50"]);
  });
});

describe("DataGrid features.pagination.renderPager", () => {
  it("allows replacing the default pager with headless Pagination primitives via toPaginationController", () => {
    const rows = Array.from({ length: 12 }, (_, i) => ({
      id: String(i + 1),
      name: `Row ${i + 1}`,
    }));

    render(
      <DataGrid
        aria-label="Paged grid"
        rows={rows}
        columns={[{ id: "name", header: "Name", accessorKey: "name" }]}
        getRowId={(r) => r.id}
        features={{
          pagination: {
            pageSize: 5,
            renderPager: (gridPage) => (
              <Pagination.Root
                value={toPaginationController(gridPage)}
                aria-label="Custom grid pager"
              >
                <Pagination.Prev>Prev</Pagination.Prev>
                <Pagination.Summary />
                <Pagination.Next>Next</Pagination.Next>
              </Pagination.Root>
            ),
          },
        }}
      />,
    );

    expect(screen.getByRole("navigation", { name: "Custom grid pager" })).toBeTruthy();
    expect(screen.getByText("Showing 1–5 of 12")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByText("Showing 6–10 of 12")).toBeTruthy();
  });

  it("updates manual rowCount in place without recreating the managed grid instance", () => {
    const onGridReady = vi.fn();
    const rows = [{ id: "1", name: "Row 1" }];
    const columns = [{ id: "name", header: "Name", accessorKey: "name" as const }];
    const getRowId = (r: { id: string }) => r.id;

    const { rerender } = render(
      <DataGrid
        aria-label="Manual paged grid"
        rows={rows}
        columns={columns}
        getRowId={getRowId}
        onGridReady={onGridReady}
        features={{ pagination: { manual: true, pageSize: 5, rowCount: 10 } }}
      />,
    );

    expect(onGridReady).toHaveBeenCalledTimes(1);
    const firstInstance = onGridReady.mock.calls[0]?.[0];

    rerender(
      <DataGrid
        aria-label="Manual paged grid"
        rows={rows}
        columns={columns}
        getRowId={getRowId}
        onGridReady={onGridReady}
        features={{ pagination: { manual: true, pageSize: 5, rowCount: 25 } }}
      />,
    );

    expect(onGridReady).toHaveBeenCalledTimes(1);
    expect(firstInstance.getModule("pagination").api.getPaginationState().rowCount).toBe(25);
    expect(firstInstance.getModule("pagination").api.getPaginationState().pageCount).toBe(5);
  });

  it("supports features.pagination.renderPager in external instance mode", () => {
    const rows = Array.from({ length: 12 }, (_, i) => ({
      id: String(i + 1),
      name: `Row ${i + 1}`,
    }));
    const instance = createDataGrid<{ id: string; name: string }, string, string>({
      rows,
      columns: [{ id: "name", getValue: (r) => r.name }],
      getRowId: (r) => r.id,
      modules: [pagination({ initial: { pageSize: 5 } })],
    });

    render(
      <DataGrid
        aria-label="External paged grid"
        instance={instance}
        features={{
          pagination: {
            renderPager: (gridPage) => (
              <Pagination.Root
                value={toPaginationController(gridPage)}
                aria-label="External custom pager"
              >
                <Pagination.Summary />
                <Pagination.Next>Next</Pagination.Next>
              </Pagination.Root>
            ),
          },
        }}
      />,
    );

    expect(screen.getByRole("navigation", { name: "External custom pager" })).toBeTruthy();
    expect(screen.getByText("Showing 1–5 of 12")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByText("Showing 6–10 of 12")).toBeTruthy();
    instance.dispose();
  });
});
