import {
  attachDataGridCell,
  attachDataGridContainer,
  createDataGrid,
} from "@zealakit/datagrid-vanilla";

type Person = { readonly id: string; readonly name: string; readonly role: string };

const rows: readonly Person[] = [
  { id: "1", name: "Ada Lovelace", role: "Architect" },
  { id: "2", name: "Grace Hopper", role: "Compiler Lead" },
];

const grid = createDataGrid<Person, string, "name" | "role">({
  rows: [...rows],
  getRowId: (row) => row.id,
  columns: [
    { id: "name", getValue: (row) => row.name },
    { id: "role", getValue: (row) => row.role },
  ],
});

const root = document.getElementById("grid");
if (root) {
  root.setAttribute("aria-label", "Team directory");
  attachDataGridContainer(root, { grid });
  const body = document.createElement("div");
  body.setAttribute("role", "rowgroup");
  root.appendChild(body);

  for (const row of rows) {
    const rowEl = document.createElement("div");
    rowEl.setAttribute("role", "row");
    body.appendChild(rowEl);
    for (const colId of ["name", "role"] as const) {
      const cellEl = document.createElement("div");
      cellEl.textContent = row[colId];
      rowEl.appendChild(cellEl);
      attachDataGridCell(cellEl, {
        grid,
        cell: { rowId: row.id, columnId: colId },
      });
    }
  }
}
