# Zealakit Data Grid (Zealagrid)

> [English](https://github.com/zealakit/datagrid/blob/main/README.md) · **Tiếng Việt** · [中文](https://github.com/zealakit/datagrid/blob/main/README_CN.md)

Zealakit Data Grid là thư viện data grid **headless-first** cho các tương tác kiểu bảng tính:
chọn ô, vùng chọn, chỉnh sửa, điều hướng bàn phím, clipboard và undo/redo. Phần logic tương tác do
thư viện quản lý; dữ liệu, markup, editor và style vẫn thuộc về ứng dụng.

React adapter cung cấp ba cấp API từ một entry point duy nhất, `@zealakit/datagrid-react`:

| Cấp API                 | Mô tả                                                                |
| ----------------------- | -------------------------------------------------------------------- |
| **Prebuilt Components** | Component dựng sẵn với default hợp lý và cấu hình thuận tiện.        |
| **Base Components**     | Component headless nhỏ, có thể ghép để tự xây giao diện.             |
| **Hooks & Functions**   | API cấp thấp để điều khiển trực tiếp trạng thái và hành vi của grid. |

Cả ba cấp dùng chung một instance và engine. Mọi API và type công khai đều được export từ package
root; không cần và không hỗ trợ import qua subpath.

## Bắt đầu nhanh

```bash
npm install @zealakit/datagrid-react @zealakit/ui-engine
```

```tsx
import { useState } from "react";
import { DataGrid } from "@zealakit/datagrid-react";
import type { DataGridCellChange, DataGridColumns } from "@zealakit/datagrid-react";

type Person = { id: number; name: string; role: string };

const initialRows: Person[] = [
  { id: 1, name: "Ada", role: "Engineer" },
  { id: 2, name: "Grace", role: "Admiral" },
];

const columns = [
  { id: "name", header: "Name", accessorKey: "name", type: "text", editable: true },
  { id: "role", header: "Role", accessorKey: "role", type: "text" },
] satisfies DataGridColumns<Person>;

export function PeopleGrid() {
  const [rows, setRows] = useState(initialRows);

  const handleCellChange = (change: DataGridCellChange<Person, number, string>) => {
    setRows((current) =>
      current.map((row) =>
        row.id === change.cell.rowId ? { ...row, name: String(change.value) } : row,
      ),
    );
  };

  return (
    <DataGrid
      rows={rows}
      columns={columns}
      getRowId={(row) => row.id}
      onCellChange={handleCellChange}
      aria-label="People"
    />
  );
}
```

Chế độ chỉnh sửa được bật tự động khi có ít nhất một cột `editable` và có writer như
`onCellChange`. Xem [hướng dẫn Prebuilt Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/prebuilt-components.md)
để biết về kiểu cột, custom cell, editor, feature và lifecycle.

## Khái niệm chính

- **Ô có identity ổn định.** Một ô là `{ rowId, columnId }`, lấy từ `getRowId` và ID cột, không
  dùng index mảng.
- **Một grid instance.** Mỗi instance có tối đa một active cell, selected cell, range và editing
  session. Cùng một instance có thể dùng bởi Prebuilt, Base và UI dùng hooks.
- **Draft không phải dữ liệu.** Editing lưu initial value và draft. Dữ liệu ứng dụng chỉ thay đổi
  khi callback commit chấp nhận giá trị.
- **Editing tường minh.** Validation chạy trước commit. Grid không commit khi blur, unmount hoặc
  scroll.
- **Ứng dụng sở hữu dữ liệu.** Fetching, sorting, filtering, pagination, persistence và
  virtualization là trách nhiệm của ứng dụng.
- **Sử dụng tăng dần.** Bắt đầu với `DataGrid`; thay từng phần bằng Base Components hoặc dùng cùng
  instance qua Hooks & Functions khi cần kiểm soát sâu hơn.

## Tài liệu

Website docs nằm ở [`apps/docs`](https://github.com/zealakit/datagrid/blob/main/apps/docs) (Astro Starlight):

```bash
pnpm sync:docs
pnpm dev:docs
```

Tài liệu React (markdown nguồn, được sync vào site):

- [Giới thiệu và cài đặt](https://github.com/zealakit/datagrid/blob/main/packages/react/README_VI.md)
- [Prebuilt Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/prebuilt-components.md)
- [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/base-components.md)
- [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/hooks-and-functions.md)
- [Ví dụ](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/examples.md)
- [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/api-reference.md)

Tài nguyên khác:

- [Core engine internals](https://github.com/zealakit/datagrid/blob/main/packages/core/README.md)
- [Đóng góp](https://github.com/zealakit/datagrid/blob/main/CONTRIBUTING.md)
- [Benchmarks](https://github.com/zealakit/datagrid/blob/main/benchmarks/README.md)
- Bản dịch: [English](https://github.com/zealakit/datagrid/blob/main/README.md) · [中文](https://github.com/zealakit/datagrid/blob/main/README_CN.md)

## Phạm vi và giới hạn

Phạm vi hiện tại:

- Các adapter: `@zealakit/datagrid-react`, `@zealakit/datagrid-vue`, `@zealakit/datagrid-svelte` và `@zealakit/datagrid-vanilla` cùng các ví dụ `examples/{vanilla,react,vue,svelte,nextjs}`.
- Không có sorting, filtering, pagination, data fetching hay formula engine tích hợp.
- Không có virtualizer tích hợp; ứng dụng tự quản lý virtual window và scroll container.
- Clipboard dùng text TSV; không hỗ trợ HTML/rich/Excel clipboard.
- Không có fill handle, collaborative editing, persistent history hoặc time-travel history.
- Frozen layout và announcements là hook tuỳ chọn, không bắt buộc.
- Chưa hoàn tất kiểm thử thủ công với screen reader và hydration.

Xem [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/api-reference.md) để biết API công khai và phần
phạm vi, giới hạn ở trên.

## Giấy phép

MIT
