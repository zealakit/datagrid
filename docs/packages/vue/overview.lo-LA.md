# @zealakit/datagrid-vue

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

ຕົວແປງ Vue 3 ສຳລັບ Zealakit Data Grid (Zealagrid): `<DataGrid>` ແບບສຳເລັດຮູບ, ຄອມໂພເນັນພື້ນຖານ `<Grid*>` ທີ່ປະກອບໄດ້, ແລະ Composition API composables ແບບຕອບສະໜອງທີ່ສ້າງຂຶ້ນເທິງເຄື່ອງຈັກ headless ທີ່ໃຊ້ຮ່ວມກັນ.

## Installation

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-vue @zealakit/ui-engine
# Optional (recommended for form/cell validation):
npm install vee-validate
```

- **Peer dependencies:** `vue` (`^3.5.0`), `@zealakit/ui-engine` (`^1.0.0-beta.3`).
- `@zealakit/datagrid`, `@zealakit/ui-engine`, ແລະ `vue` ຖືກປະກາດເປັນ peer dependencies.
- ນຳເຂົ້າທຸກຢ່າງຈາກ `"@zealakit/datagrid-vue"` (ບໍ່ຮອງຮັບການນຳເຂົ້າຜ່ານເສັ້ນທາງຍ່ອຍ).

## Quick Start (Managed Mode)

```vue
<script setup lang="ts">
import { ref } from "vue";
import { DataGrid } from "@zealakit/datagrid-vue";
import type { DataGridColumn } from "@zealakit/datagrid-vue";

type Row = { id: string; name: string; amount: number };

const rows = ref<Row[]>([
  { id: "1", name: "Ada Lovelace", amount: 420 },
  { id: "2", name: "Grace Hopper", amount: 890 },
]);

const columns = [
  { id: "name", header: "Name", getValue: (r: Row) => r.name, editable: true },
  { id: "amount", header: "Amount", getValue: (r: Row) => r.amount, editable: true },
];

function handleCellChange(change: { cell: { rowId: string; columnId: string }; value: unknown }) {
  rows.value = rows.value.map((r) =>
    r.id === change.cell.rowId ? { ...r, [change.cell.columnId]: change.value } : r,
  );
}
</script>

<template>
  <DataGrid
    :rows="rows"
    :columns="columns"
    :get-row-id="(r: Row) => r.id"
    :on-cell-change="handleCellChange"
    aria-label="Orders"
  />
</template>
```

## ARIA Grid Table CSS

`@zealakit/datagrid-vue` ສະແດງຜົນ `<div>` ທີ່ມີ ARIA roles ແບບເຊແມນຕິກ (`[role="grid"]`, `[role="rowgroup"]`, `[role="row"]`, `[role="columnheader"]`, `[role="gridcell"]`). ເພີ່ມໂຄງຮ່າງຕາຕະລາງ CSS ເພື່ອການຈັດລຽງຖັນທີ່ສະອາດ:

```css
[role="grid"] {
  display: table;
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
}
[role="grid"] > [role="rowgroup"]:first-child { display: table-header-group; }
[role="grid"] > [role="rowgroup"]:last-child { display: table-row-group; }
[role="row"] { display: table-row; }
[role="columnheader"], [role="gridcell"], [role="rowheader"] {
  display: table-cell;
  vertical-align: middle;
}
```

## Composables & Important Notes

- **ຄອມໂພເນັນ:** `DataGrid`, `Grid`, `GridHeader`, `GridHeaderRow`, `GridColumnHeader`, `GridBody`, `GridRow`, `GridCell`, `DataGridEditor`.
- **Composables:** `createDataGrid`, `useDataGridState`, `useDataGridCell`, `useDataGridSelection`, `useDataGridEditing`, `useDataGridRange`, `useDataGridHistory`, `useDataGridAnnouncements`.
- **ການແກ້ໄຂເມື່ອໃຊ້ `instance` ພາຍນອກ:** ເມື່ອສົ່ງ `:instance="grid"` ໄປຍັງ `<DataGrid>`, ທຸກຖັນທີ່ສາມາດແກ້ໄຂໄດ້ຕ້ອງລະບຸ `component` (ຕົວຢ່າງ: ຕົວແກ້ໄຂເຊວ `useField` ຂອງ VeeValidate). `<DataGrid>` ຈະແນບຕົວແກ້ໄຂຂໍ້ຄວາມເລີ່ມຕົ້ນໂດຍອັດຕະໂນມັດສະເພາະໃນໂໝດ managed ເທົ່ານັ້ນ.
- **ໂຄງສ້າງສະຖານະປະຫວັດ:** `useDataGridHistory(grid)` ສົ່ງຄືນ `{ state, undo, redo, clearHistory }` — ອ່ານ `history.state.value.canUndo` ແລະ `history.state.value.canRedo`.
- **ລາຍເຊັນການກວດສອບ:** `validateEdit` ໄດ້ຮັບ `{ row, cell, value, signal }` (ໃຊ້ `value`, ບໍ່ແມ່ນ `draftValue`).
- **ການທຳລາຍອິນສະແຕນ:** ເອີ້ນ `onBeforeUnmount(() => grid.dispose())` ສຳລັບອິນສະແຕນທີ່ທ່ານສ້າງດ້ວຍ `createDataGrid`.

## Examples & AI Skill

- ຕົວຢ່າງ 3 ແທັບທີ່ໃຊ້ງານໄດ້ (Prebuilt, Base + Composables, Benchmark 1,000+ ແຖວ & VeeValidate): [`examples/vue`](https://github.com/zealakit/datagrid/tree/main/examples/vue) (`pnpm dev:vue`)
- ສັນຍາ AI ແລະ ມືອາຊີບສະບັບເຕັມ: [`skills/datagrid-vue.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vue.md)

## License

MIT
