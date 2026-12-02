# `@zealakit/datagrid-vue`

> [English](https://github.com/zealakit/datagrid/blob/main/packages/vue/README.md) · **Tiếng Việt** · [中文](https://github.com/zealakit/datagrid/blob/main/packages/vue/README_CN.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Adapter Vue 3 cho Zealakit Data Grid (Zealagrid): Prebuilt `<DataGrid>`, các Base Component `<Grid*>` dễ lắp ghép và bộ Composition API composables trên cùng engine headless.

## Cài đặt

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-vue @zealakit/ui-engine
# Tùy chọn (khuyên dùng để validate ô/form trong Vue):
npm install vee-validate
```

- **Peer dependencies:** `vue` (`^3.5.0`), `@zealakit/ui-engine` (`^1.0.0-beta.1`).
- `@zealakit/datagrid`, `@zealakit/ui-engine`, và `vue` là peer dependencies; `@zealakit/datagrid-dom` đã được đóng gói sẵn, không cần cài đặt riêng.
- Luôn import từ `"@zealakit/datagrid-vue"` (không dùng subpath import).

## Bắt đầu nhanh (Chế độ Managed)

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

const columns: DataGridColumn<Row>[] = [
  { id: "name", header: "Name", accessorKey: "name", editable: true },
  { id: "amount", header: "Amount", accessorKey: "amount", editable: true },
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

## CSS cho bố cục bảng ARIA

`@zealakit/datagrid-vue` render các thẻ `<div>` có ARIA role (`[role="grid"]`, `[role="rowgroup"]`, `[role="row"]`, `[role="columnheader"]`, `[role="gridcell"]`). Hãy dùng CSS table layout để các cột thẳng hàng:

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

## Composables & Lưu ý quan trọng

- **Components:** `DataGrid`, `Grid`, `GridHeader`, `GridHeaderRow`, `GridColumnHeader`, `GridBody`, `GridRow`, `GridCell`, `DataGridEditor`.
- **Composables:** `createDataGrid`, `useDataGridState`, `useDataGridCell`, `useDataGridSelection`, `useDataGridEditing`, `useDataGridRange`, `useDataGridHistory`, `useDataGridAnnouncements`.
- **Chỉnh sửa khi dùng `:instance="grid"` bên ngoài:** Mọi cột có `editable: true` **bắt buộc** khai báo `component` (ví dụ editor dùng `useField` của VeeValidate). `<DataGrid>` chỉ tự gắn editor văn bản mặc định ở chế độ managed.
- **Cấu trúc `useDataGridHistory`:** Trả về `{ state, undo, redo, clearHistory }` — đọc `history.state.value.canUndo` và `history.state.value.canRedo`.
- **Tham số `validateEdit`:** Nhận `{ row, cell, value, signal }` (dùng `value`, không phải `draftValue`).
- **Dọn dẹp tài nguyên:** Gọi `onBeforeUnmount(() => grid.dispose())` với instance tự tạo qua `createDataGrid`.

## Ví dụ & AI Skill

- Ứng dụng ví dụ 3 tab (Prebuilt, Base + Composables, Benchmark 1.000+ dòng & VeeValidate): [`examples/vue`](https://github.com/zealakit/datagrid/tree/main/examples/vue) (`pnpm dev:vue`)
- Quy tắc đầy đủ cho AI & lập trình viên: [`skills/datagrid-vue.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vue.md)

## Giấy phép

MIT
