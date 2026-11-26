# @zealakit/datagrid-react

> [English](https://github.com/zealakit/datagrid/blob/main/packages/react/README.md) · **Tiếng Việt** · [中文](https://github.com/zealakit/datagrid/blob/main/packages/react/README_CN.md)

React adapter cho Zealakit Data Grid (Zealagrid). Package cung cấp hành vi tương tác kiểu bảng tính — chọn ô,
vùng chọn, chỉnh sửa, điều hướng bàn phím, clipboard và undo/redo — trong khi dữ liệu, markup,
editor và style vẫn thuộc về ứng dụng.

Engine độc lập framework được bundle trong package này. React và React DOM là peer dependency; bạn chỉ cần cài
`@zealakit/datagrid-react`.

## Cài đặt

```bash
npm install @zealakit/datagrid-react @zealakit/ui-engine
```

Yêu cầu:

- React và React DOM `^18.0.0 || ^19.0.0`
- Bundler hoặc Node runtime hỗ trợ ESM
- Không có runtime dependency ngoài React và React DOM (dùng cho portal context menu Prebuilt)
- Core đã được bundle; không cài `@zealakit/datagrid-core`

## Ba cấp API

| Cấp API                 | Phù hợp với                                            |
| ----------------------- | ------------------------------------------------------ |
| **Prebuilt Components** | Có grid hoạt động với cấu hình tối thiểu.              |
| **Base Components**     | Tự xây layout và hành vi grid.                         |
| **Hooks & Functions**   | Tích hợp hành vi grid vào component và logic ứng dụng. |

Cả ba cấp dùng chung instance, Core engine, state, interaction handler và lifecycle. Khi chuyển từ
`DataGrid` sang `Grid` hoặc hooks, model bên dưới không thay đổi.

```tsx
import {
  DataGrid,
  Grid,
  GridRow,
  GridCell,
  createDataGrid,
  useDataGridState,
} from "@zealakit/datagrid-react";
```

Không có subpath import (`/hooks`, `/components`, `/prebuilt`, `/utils`). Mọi API và type công khai
đều có tại `@zealakit/datagrid-react`.

## Tài liệu

Bắt đầu với Prebuilt Components; chỉ chuyển sang Base Components hoặc Hooks & Functions khi cần
kiểm soát nhiều hơn.

1. [Prebuilt Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/prebuilt-components.md) — điểm bắt đầu được khuyến nghị
2. [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/base-components.md) — tự ghép giao diện grid
3. [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/hooks-and-functions.md) — state, command và hành vi tuỳ chỉnh
4. [Ví dụ](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/examples.md) — ví dụ thực tế cho từng cấp API
5. [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/api-reference.md) — instance method, option, type và bàn phím

Liên quan:

- [Tổng quan repository](https://github.com/zealakit/datagrid/blob/main/README_VI.md)
- [Core engine internals](https://github.com/zealakit/datagrid/blob/main/packages/core/README.md)
- [Đóng góp](https://github.com/zealakit/datagrid/blob/main/CONTRIBUTING.md)

## Lưu ý về quyền sở hữu dữ liệu

Grid không bao giờ mutate rows của bạn. Truyền `rows` và `columns`, commit thay đổi qua
`onCellChange`/`onCellsChange`, rồi cập nhật state của ứng dụng. Với UI nâng cao, tạo một instance
bằng `createDataGrid` và truyền cho Base Components hoặc dùng qua hooks.

Các giới hạn đã biết, bao gồm việc không có sorting, filtering, pagination và virtualization tích
hợp, được ghi tại [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/api-reference.md) và
[README repository](https://github.com/zealakit/datagrid/blob/main/README_VI.md).

## Giấy phép

MIT
