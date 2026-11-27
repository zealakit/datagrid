<script lang="ts">
  import { DataGrid } from "@zealakit/datagrid-svelte";

  type Person = { readonly id: string; readonly name: string; readonly role: string };

  const rows: readonly Person[] = [
    { id: "1", name: "Ada Lovelace", role: "Architect" },
    { id: "2", name: "Grace Hopper", role: "Compiler Lead" },
  ];
</script>

<main>
  <h1>Zealagrid Svelte Example</h1>
  <DataGrid
    {rows}
    getRowId={(row: unknown) => (row as Person).id}
    columns={[
      { id: "name", header: "Name", getValue: (row: unknown) => (row as Person).name, editable: true },
      { id: "role", header: "Role", getValue: (row: unknown) => (row as Person).role, editable: true },
    ]}
    ariaLabel="Team directory"
  />
</main>
