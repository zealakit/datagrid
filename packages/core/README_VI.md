# @zealakit/datagrid

Lõi Zealakit Data Grid (Zealagrid) không phụ thuộc framework và chạy hoàn toàn headless. Không có DOM, không có React, không có Vue hay Svelte — chỉ có state, commands và subscriptions.

> Đọc bằng [English](./README.md) | [简体中文](./README_CN.md)

## Cài đặt

```bash
pnpm add @zealakit/datagrid
```

Nếu bạn sử dụng framework adapter (`@zealakit/datagrid-react`, `@zealakit/datagrid-vue`, `@zealakit/datagrid-svelte`, hoặc `@zealakit/datagrid-vanilla`), hãy cài đặt `@zealakit/datagrid` cùng với adapter tương ứng và `@zealakit/ui-engine`.

## Tổng quan

`createGridStore(options)` trả về một store cho mỗi instance. Adapter gọi các command và đọc snapshot; store thông báo cho các subscriber khi trạng thái tương tác thay đổi.

```ts
const store = createGridStore({
  rows,
  columns,
  getRowId,
  validateEdit,
  commitEdit,
  commitCellChanges,
});
store.selectCell({ rowId: 1, columnId: "name" });
store.getState(); // snapshot bất biến
```

## Các module

Core được tổ chức theo từng thư mục domain; mỗi domain có `index.ts` và được export qua subpath (`@zealakit/datagrid/<domain>`):

- `foundation`: `CellAddress`, hàm so sánh, listener guard, mã lỗi `GridError` / `GridRangeError`
- `view`: Kiểu cột/vùng/capability, thứ tự điều hướng, mô hình ô, hình học vùng chọn
- `store`: Shared kernel: state, notification pass, transaction commit-state
- `headers`: Nhãn cột A/B/C, chuẩn hóa cấu hình header
- `sizing`: Kích thước theo ID ổn định, phiên resize, ràng buộc min/max
- `selection`: Ô active/selected, vùng chọn, chọn hàng/cột/tất cả
- `editing`: Phiên chỉnh sửa, điều phối validate/commit, batch changes
- `history`: Undo/redo theo operation
- `clipboard`: Codec TSV có tag, lập kế hoạch copy/cut/paste/clear
- `keyboard`: Chuẩn hóa `KeyboardInput` → `KeyboardResult`, key bindings (không DOM)
- `modules`: Hợp đồng feature module, kernel giới hạn, pipeline row-model
- `row-model`: Module sorting, filtering, search, grouping, aggregates, tree, pagination
- `columns`: Ẩn/hiện, sắp xếp, ghim cột, header nhiều cấp, flex widths
- `rows`: Checked-row selection, detail panels, pinned rows, row CRUD planners
- `fill`: Ghi theo nhóm (`transaction`, `fill`, `replace`), series continuation
- `data-source`: Server block cache, LRU eviction, optimistic write overlays
- `serialization`: Export/import CSV RFC 4180 và sanitize layout-state
- `grid`: Composition root (`createGridStore`), `updateView`, thay đổi capability runtime

## Kiểm thử

```bash
pnpm test        # unit test của core chạy trên Node, không cần DOM
pnpm bench:core  # benchmark 10k dòng
pnpm typecheck
```
