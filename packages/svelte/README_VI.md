# `@zealakit/datagrid-svelte`

> [English](https://github.com/zealakit/datagrid/blob/main/packages/svelte/README.md) · **Tiếng Việt** · [中文](https://github.com/zealakit/datagrid/blob/main/packages/svelte/README_CN.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Adapter Svelte 5 cho Zealakit Data Grid (Zealagrid): Prebuilt `<DataGrid>`, các Base Component `<Grid*>` dễ lắp ghép và bộ reader phản ứng dựa trên Svelte 5 runes.

## Cài đặt

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-svelte @zealakit/ui-engine
```

- **Peer dependencies:** `svelte` (`^5.0.0`), `@zealakit/ui-engine` (`^1.0.0-beta.1`).
- `@zealakit/datagrid`, `@zealakit/ui-engine`, và `svelte` là peer dependencies; `@zealakit/datagrid-dom` đã được đóng gói sẵn, không cần cài đặt riêng.
- Luôn import từ `"@zealakit/datagrid-svelte"` (không dùng subpath import).

## Bắt đầu nhanh

```svelte
<script lang="ts">
  import { DataGrid } from "@zealakit/datagrid-svelte";
  import type { DataGridColumn } from "@zealakit/datagrid-svelte";

  type Row = { id: string; name: string; amount: number };

  let rows = $state<Row[]>([
    { id: "1", name: "Ada Lovelace", amount: 420 },
    { id: "2", name: "Grace Hopper", amount: 890 },
  ]);

  const columns: DataGridColumn<Row>[] = [
    { id: "name", header: "Name", accessorKey: "name", editable: true },
    { id: "amount", header: "Amount", accessorKey: "amount", editable: true },
  ];

  function handleCellChange(change: { cell: { rowId: string; columnId: string }; value: unknown }) {
    rows = rows.map((r) =>
      r.id === change.cell.rowId ? { ...r, [change.cell.columnId]: change.value } : r,
    );
  }
</script>

<DataGrid
  {rows}
  {columns}
  getRowId={(r) => r.id}
  onCellChange={handleCellChange}
  aria-label="Orders"
/>
```

## CSS cho bố cục bảng ARIA

`@zealakit/datagrid-svelte` render các thẻ `<div>` có ARIA role (`[role="grid"]`, `[role="rowgroup"]`, `[role="row"]`, `[role="columnheader"]`, `[role="gridcell"]`). Dùng CSS table layout để căn cột chuẩn xác:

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

## Readers & Lưu ý quan trọng

- **Components:** `DataGrid`, `Grid`, `GridHeader`, `GridHeaderRow`, `GridColumnHeader`, `GridBody`, `GridRow`, `GridCell`, `DataGridEditor`.
- **Svelte 5 Readers:** `createDataGrid`, `dataGridState`, `dataGridCell`, `dataGridSelection`, `dataGridEditing`, `dataGridRange`, `dataGridHistory`.
- **Cấu trúc `dataGridHistory`:** Trả về `{ state, undo, redo, clearHistory }` — hãy đọc `history.state.current.canUndo` và `history.state.current.canRedo` (không đọc `history.current`).
- **Đồng bộ `$state`:** Truyền mảng thuần ban đầu (`initialRows`) vào `createDataGrid({ rows: initialRows })` và đồng bộ cập nhật bằng `$effect(() => { grid.updateView({ rows }); })` để tránh cảnh báo `state_referenced_locally` của Svelte 5.
- **Dọn dẹp tài nguyên:** Gọi `onDestroy(() => grid.dispose())` với instance tự tạo qua `createDataGrid`.

## Ví dụ & AI Skill

- Ứng dụng ví dụ 3 tab (Prebuilt, Base + Runes, Benchmark 1.000+ dòng): [`examples/svelte`](https://github.com/zealakit/datagrid/tree/main/examples/svelte) (`pnpm dev:svelte`)
- Quy tắc đầy đủ cho AI & lập trình viên: [`skills/datagrid-svelte.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-svelte.md)

## Giấy phép

MIT
