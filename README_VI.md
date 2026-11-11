# Zealakit Data Grid

> [English](https://github.com/zealakit/data-grid/blob/main/README.md) · **Tiếng Việt** · [中文](https://github.com/zealakit/data-grid/blob/main/README_CN.md)

Zealakit Data Grid là một data grid **headless**: hành vi như bảng tính — chọn, chỉnh sửa, bàn phím,
clipboard, undo — mà không sở hữu markup, CSS hay editor UI của bạn. Một engine không phụ thuộc
framework, cộng thêm một adapter mỏng cho mỗi framework.

| Bạn sở hữu                                         | Thư viện sở hữu                                          |
| -------------------------------------------------- | -------------------------------------------------------- |
| Markup (`<table>`, `<div>`, CSS) và container cuộn | Ô nào đang active, đang được chọn, hoặc đang được sửa    |
| Dữ liệu row, nơi lưu trữ và việc lưu lại           | Điều hướng bàn phím và di chuyển focus                   |
| Component editor (input, select, date picker…)     | Vòng đời chỉnh sửa: bắt đầu → validate → commit / cancel |
| Phản hồi trực quan (status bar, toast, highlight)  | Selection, range, clipboard plan, ngăn xếp undo/redo     |

## Khái niệm

- **Ô có identity.** Một ô là `{ rowId, columnId }`, đến từ `getRowId` và id cột của bạn —
  không bao giờ là chỉ số mảng. Row có thể bị filter, sort hay unmount mà không mất
  selection hay một editor đang mở.
- **Một state machine.** Mỗi instance grid có nhiều nhất một ô active, một ô được chọn, một
  range và một phiên chỉnh sửa.
- **Draft không phải dữ liệu.** Khi chỉnh sửa, thư viện giữ một giá trị ban đầu cộng với một
  draft. Row của bạn chỉ thay đổi khi ứng dụng chấp nhận một commit.
- **Hoàn tất tường minh.** Validation chạy trước commit; không có gì được commit chỉ vì ô bị
  cuộn khỏi màn hình hay editor mất focus.
- **Cập nhật chi tiết.** Subscription theo từng ô, nên một lần sửa chỉ rerender một ô — không
  phải cả grid.
- **Headless.** Không có table component, không CSS đi kèm, không thư viện editor, không phụ
  thuộc virtualizer.

## Các package

| Package                     | Trạng thái     | Là gì                                                |
| --------------------------- | -------------- | ---------------------------------------------------- |
| `@zealakit/datagrid-core`   | Nội bộ         | Engine không phụ thuộc framework, bundle vào adapter |
| `@zealakit/datagrid-react`  | Công khai v1.0 | React adapter — cài gói này trong ứng dụng React     |
| `@zealakit/datagrid-vue`    | Dự kiến        | Vue adapter                                          |
| `@zealakit/datagrid-svelte` | Dự kiến        | Svelte adapter                                       |

Một ứng dụng chỉ cài một package: adapter, thứ bundle engine bên trong. React là peer dependency
của React adapter.

## Cài đặt và lưới đầu tiên

```bash
npm install @zealakit/datagrid-react
```

```tsx
import {
  createDataGrid,
  useDataGridCell,
  useDataGridContainer,
  useDataGridKeyboard,
} from "@zealakit/datagrid-react";

// One instance per screen, created outside render.
const grid = createDataGrid({ rows, columns, getRowId: (row) => row.id });

// Per cell: identity in, accessible props out.
const { cellProps } = useDataGridCell(grid, { rowId, columnId });

// On the grid container: keyboard navigation, editing and focus.
const onKeyDown = useDataGridKeyboard(grid);
const { gridProps } = useDataGridContainer(grid, { rowCount, columnCount });
```

Đoạn code dùng React adapter vì đây là adapter đầu tiên được triển khai. Mọi adapter đều có cùng
một hình dạng: tạo một instance, gán identity cho từng ô, spread các prop mà adapter trả về, rồi
tự render markup của bạn.

## Tài liệu

README của từng package là nguồn thông tin chuẩn cho framework đó — cài đặt, hướng dẫn từng bước,
editor contract và bảng tra API.

- **English** — [React guide and API](https://github.com/zealakit/data-grid/blob/main/packages/react/README.md)
- **Tiếng Việt** — [Hướng dẫn React và API](https://github.com/zealakit/data-grid/blob/main/packages/react/README_VI.md)
- **中文** — [React 使用指南与 API](https://github.com/zealakit/data-grid/blob/main/packages/react/README_CN.md)
- **Dành cho contributor** — [Cấu trúc bên trong Core](https://github.com/zealakit/data-grid/blob/main/packages/core/README.md), [đóng góp](https://github.com/zealakit/data-grid/blob/main/CONTRIBUTING.md), [benchmarks](https://github.com/zealakit/data-grid/blob/main/benchmarks/README.md)

## Trạng thái

Zealakit Data Grid v1.0: React adapter bao phủ chỉnh sửa, chọn, range, dynamic data view, capability/read-only,
clipboard có codec theo cột, history, sizing, announcement accessibility và frozen layout. Đã
kiểm chứng với React 19 và 18 cùng TypeScript 5.9; xem
[mức sẵn sàng phát hành](https://github.com/zealakit/data-grid/blob/main/RELEASE_READINESS.md).
Fill handle, clipboard rich/Excel, history cộng tác/persistent, sort/filter, virtualizer tích hợp
và adapter Vue/Svelte chưa được triển khai.

## Giấy phép

MIT
