import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";
import { describe, expect, it } from "vitest";
import { Grid, GridCell, GridRow, createDataGrid } from "../src/index.js";

describe("Vue SSR", () => {
  it("renders the grid on the server without touching the DOM", async () => {
    expect(typeof document).toBe("undefined");

    const grid = createDataGrid<{ id: number; name: string }, number, string>({
      rows: [{ id: 1, name: "a" }],
      columns: [{ id: "name", getValue: (row) => row.name }],
      getRowId: (row) => row.id,
    });
    const html = await renderToString(
      createSSRApp({
        render: () =>
          h(Grid, { instance: grid as never, rowCount: 1, columnCount: 1 }, () =>
            h(GridRow, { rowIndex: 1 }, () =>
              h(GridCell, { rowId: 1, columnId: "name" }, { default: () => "a" }),
            ),
          ),
      }),
    );

    expect(html).toContain('role="grid"');
    expect(html).toContain('role="gridcell"');
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('aria-rowcount="1"');
    grid.dispose();
  });
});
