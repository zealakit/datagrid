import { createApp, defineComponent, h, ref } from "vue";
import { DataGrid } from "@zealakit/datagrid-vue";

type Person = { readonly id: string; readonly name: string; readonly role: string };

const App = defineComponent({
  name: "App",
  setup() {
    const rows = ref<readonly Person[]>([
      { id: "1", name: "Ada Lovelace", role: "Architect" },
      { id: "2", name: "Grace Hopper", role: "Compiler Lead" },
    ]);

    return () =>
      h("main", [
        h("h1", "Zealagrid Vue Example"),
        h(DataGrid, {
          rows: rows.value,
          getRowId: (row: unknown) => (row as Person).id,
          columns: [
            {
              id: "name",
              header: "Name",
              getValue: (row: unknown) => (row as Person).name,
              editable: true,
            },
            {
              id: "role",
              header: "Role",
              getValue: (row: unknown) => (row as Person).role,
              editable: true,
            },
          ],
          ariaLabel: "Team directory",
        }),
      ]);
  },
});

createApp(App).mount("#app");
