// @vitest-environment node
import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { DataGrid } from "../../src/index.js";
import type { DataGridColumns } from "../../src/index.js";

type User = {
  id: number;
  name: string;
  role: "Engineer" | "Admiral";
};

const users: readonly User[] = [
  { id: 1, name: "Ada", role: "Engineer" },
  { id: 2, name: "Grace", role: "Admiral" },
];

const columns = [
  { id: "name", header: "Name", accessorKey: "name" },
  { id: "role", header: "Role", accessorKey: "role" },
] satisfies DataGridColumns<User>;

describe("Simple DataGrid SSR", () => {
  it("renders the managed grid without accessing the DOM", () => {
    const html = renderToString(
      <DataGrid rows={users} columns={columns} getRowId={(row) => row.id} aria-label="SSR users" />,
    );

    expect(html).toContain("SSR users");
    expect(html).toContain("Ada");
    expect(html).toContain("Grace");
    expect(html).toContain("Name");
    expect(html).toContain("Role");
    expect(html).toContain('role="grid"');
  });
});
