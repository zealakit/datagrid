# Zealakit Data Grid (Zealagrid)

> [English](https://github.com/zealakit/datagrid/blob/main/README.md) · **Tiếng Việt** · [中文](https://github.com/zealakit/datagrid/blob/main/README_CN.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Zealakit Data Grid (**Zealagrid**) là thư viện bảng dữ liệu **headless-first, hỗ trợ tương tác kiểu bảng tính** được xây dựng trên một engine lõi độc lập framework. Thư viện cung cấp điều hướng bàn phím, chọn ô và vùng ô (range), chỉnh sửa trực tiếp có kiểm tra dữ liệu bất đồng bộ, clipboard TSV/HTML, lịch sử hoàn tác/làm lại (undo/redo), fill handle, sắp xếp, lọc, tìm kiếm, gom nhóm, cây phân cấp (tree), phân trang, ảo hóa (virtualization), kéo đổi kích thước cột/hàng và xuất CSV/layout — trong khi dữ liệu, markup, editor và giao diện (CSS) hoàn toàn thuộc quyền kiểm soát của ứng dụng.

## Các gói (`v1.0.0-beta.3`)

Cài đặt `@zealakit/datagrid` nếu chỉ dùng lõi headless, hoặc cài đặt adapter cho framework bạn dùng cùng với `@zealakit/datagrid`, và `@zealakit/ui-engine` (chỉ dùng cho thông báo trợ năng live-region và quản lý lớp phủ/phím Escape — không áp đặt giao diện hay theme):

| Gói | Framework | Cài đặt | Hướng dẫn & AI Skill |
| --- | --- | --- | --- |
| [`@zealakit/datagrid`](https://github.com/zealakit/datagrid/blob/main/packages/core/README_VI.md) | Headless Core (TS/JS) | `pnpm add @zealakit/datagrid` | [Hướng dẫn Core](https://github.com/zealakit/datagrid/blob/main/packages/core/README_VI.md) |
| [`@zealakit/datagrid-react`](https://github.com/zealakit/datagrid/blob/main/packages/react/README_VI.md) | React 18 & 19 | `pnpm add @zealakit/datagrid @zealakit/datagrid-react @zealakit/ui-engine` | [React Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-react.md) |
| [`@zealakit/datagrid-vue`](https://github.com/zealakit/datagrid/blob/main/packages/vue/README_VI.md) | Vue 3.5+ | `pnpm add @zealakit/datagrid @zealakit/datagrid-vue @zealakit/ui-engine` | [Vue Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vue.md) |
| [`@zealakit/datagrid-svelte`](https://github.com/zealakit/datagrid/blob/main/packages/svelte/README_VI.md) | Svelte 5 | `pnpm add @zealakit/datagrid @zealakit/datagrid-svelte @zealakit/ui-engine` | [Svelte Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-svelte.md) |
| [`@zealakit/datagrid-vanilla`](https://github.com/zealakit/datagrid/blob/main/packages/vanilla/README_VI.md) | Vanilla DOM / TS | `pnpm add @zealakit/datagrid @zealakit/datagrid-vanilla @zealakit/ui-engine` | [Vanilla Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vanilla.md) |

## Ba cấp độ API lũy tiến

Mọi framework adapter đều cung cấp 3 cấp độ trên cùng một instance và engine:

| Cấp độ API | Phù hợp khi |
| --- | --- |
| **1. Prebuilt `<DataGrid>`** | Muốn có bảng chạy ngay trong 60 giây với cấu hình mặc định hợp lý. |
| **2. Base `<Grid*>` Components** | Cần toàn quyền kiểm soát HTML markup, CSS (Tailwind, shadcn/ui) và custom editor. |
| **3. Hooks / Composables / Runes / Imperative** | Cần điều khiển trực tiếp state, thanh công cụ tùy biến và tích hợp headless. |

## Bắt đầu nhanh trong 60 giây (React)

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-react @zealakit/ui-engine
```

```tsx
import { useCallback, useMemo, useState } from "react";
import { DataGrid } from "@zealakit/datagrid-react";
import type { DataGridCellChange, DataGridColumns } from "@zealakit/datagrid-react";

type Person = { id: number; name: string; role: string };

const INITIAL_ROWS: Person[] = [
  { id: 1, name: "Ada Lovelace", role: "Engineer" },
  { id: 2, name: "Grace Hopper", role: "Admiral" },
];

const COLUMNS = [
  { id: "name", header: "Name", accessorKey: "name", type: "text", editable: true },
  { id: "role", header: "Role", accessorKey: "role", type: "text", editable: true },
] satisfies DataGridColumns<Person>;

export function PeopleGrid() {
  const [rows, setRows] = useState(INITIAL_ROWS);
  const getRowId = useCallback((row: Person) => row.id, []);
  const features = useMemo(() => ({ editing: true, sorting: true, history: true }), []);

  const handleCellChange = useCallback((change: DataGridCellChange<Person, number, unknown>) => {
    setRows((current) =>
      current.map((row) =>
        row.id === change.cell.rowId
          ? { ...row, [change.cell.columnId]: String(change.value ?? "") }
          : row,
      ),
    );
  }, []);

  return (
    <DataGrid
      rows={rows}
      columns={COLUMNS}
      getRowId={getRowId}
      onCellChange={handleCellChange}
      features={features}
      aria-label="People"
    />
  );
}
```

Bạn dùng Vue, Svelte hay Vanilla DOM? Xem ngay [`packages/vue/README_VI.md`](https://github.com/zealakit/datagrid/blob/main/packages/vue/README_VI.md), [`packages/svelte/README_VI.md`](https://github.com/zealakit/datagrid/blob/main/packages/svelte/README_VI.md) hoặc [`packages/vanilla/README_VI.md`](https://github.com/zealakit/datagrid/blob/main/packages/vanilla/README_VI.md).

## Các khái niệm cốt lõi

- **Định danh ô ổn định:** Mỗi ô được xác định bằng `{ rowId, columnId }` từ `getRowId` và ID cột — không bao giờ dùng chỉ số mảng (array index).
- **Một instance duy nhất:** Mỗi grid instance chỉ có tối đa một ô active, một vùng chọn và một phiên chỉnh sửa. Prebuilt, Base và hooks/composables dùng chung cùng một instance.
- **Bản nháp không phải dữ liệu thật:** Phiên chỉnh sửa lưu `initialValue` và `draftValue` riêng. Mảng `rows` của bạn chỉ thay đổi khi `onCellChange` hoặc `onCellsChange` xác nhận lưu.
- **Chỉnh sửa tường minh:** Kiểm tra hợp lệ đồng bộ/bất đồng bộ chạy trước khi commit (hỗ trợ hủy bằng `AbortSignal`). Grid không tự ý lưu khi blur, unmount hay cuộn trang.
- **Ứng dụng sở hữu dữ liệu và giao diện:** Grid không bao giờ đột biến mảng `rows` của bạn và không ép buộc theme CSS.
- **Pipeline module tích hợp sẵn:** Bật linh hoạt `sorting`, `filtering`, `search`, `grouping`, `tree`, `pagination`, `columnLayout`, `rows`, `dataSource` block cache, ảo hóa Fenwick `virtualization`, `clipboard`, `history`, `fillHandle` và xuất CSV/layout.

## Ví dụ chạy thực tế

Mỗi ví dụ là ứng dụng 3 tab hoàn chỉnh (Prebuilt, Base + kiểm tra dữ liệu tùy chỉnh, và Benchmark 1.000+ dòng):

```bash
pnpm install
pnpm dev:react    # examples/react   (React + React Hook Form + Zod)
pnpm dev:nextjs   # examples/nextjs  (Next.js App Router)
pnpm dev:vue      # examples/vue     (Vue 3 + VeeValidate)
pnpm dev:svelte   # examples/svelte  (Svelte 5 Runes)
pnpm dev:vanilla  # examples/vanilla (Vanilla DOM + Zod)
```

## Tài liệu & Đặc tả kỹ thuật

### Hướng dẫn theo framework
- [React README (VI)](https://github.com/zealakit/datagrid/blob/main/packages/react/README_VI.md) · [Prebuilt](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/prebuilt-components.md) · [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/base-components.md) · [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/hooks-and-functions.md) · [Examples](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/examples.md) · [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md)
- [Vue README (VI)](https://github.com/zealakit/datagrid/blob/main/packages/vue/README_VI.md)
- [Svelte README (VI)](https://github.com/zealakit/datagrid/blob/main/packages/svelte/README_VI.md)
- [Vanilla README (VI)](https://github.com/zealakit/datagrid/blob/main/packages/vanilla/README_VI.md)

### AI Skills & Đặc tả kỹ thuật
- AI Skills theo framework: [`skills/datagrid-react.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-react.md) · [`skills/datagrid-vue.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vue.md) · [`skills/datagrid-svelte.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-svelte.md) · [`skills/datagrid-vanilla.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vanilla.md)
- Kiến trúc & đặc tả: [`docs/brd.md`](https://github.com/zealakit/datagrid/blob/main/docs/brd.md) · [`docs/spec.md`](https://github.com/zealakit/datagrid/blob/main/docs/spec.md) · [`packages/core/README.md`](https://github.com/zealakit/datagrid/blob/main/packages/core/README.md)
- Đóng góp & benchmark: [`CONTRIBUTING.md`](https://github.com/zealakit/datagrid/blob/main/CONTRIBUTING.md) · [`AGENTS.md`](https://github.com/zealakit/datagrid/blob/main/AGENTS.md) · [`benchmarks/README.md`](https://github.com/zealakit/datagrid/blob/main/benchmarks/README.md)

## Phạm vi và giới hạn

- **Đã bao gồm:** 4 adapter công khai (`react`, `vue`, `svelte`, `vanilla`), pipeline cột/hàng dạng module (`sorting`, `filtering`, `search`, `grouping`, `tree`, `pagination`, `columnLayout`, `rows`), server block cache (`dataSource`), ảo hóa Fenwick tích hợp (`useDataGridVirtualizer` và tự động ảo hóa khi vượt 1.000 dòng ở Prebuilt), clipboard TSV & HTML `<table>` có bảo vệ công thức (`formulaGuard`), hoàn tác/làm lại theo thao tác, fill handle, đổi kích thước cột/hàng, tương thích TanStack Table và xuất CSV/layout.
- **Ngoài phạm vi `v1.0.0-beta.3`:** Không tích hợp sẵn trình xuất nhị phân XLSX (ứng dụng tự tạo XLSX qua `getDataGridExportMatrix`), không hỗ trợ chọn nhiều vùng rời rạc (multi-range), không hỗ trợ lịch sử cộng tác/lưu trữ lâu dài (chỉ undo/redo trong bộ nhớ), và không kết hợp đồng thời `grouping` + `tree` (`DG0011`).

## Giấy phép

MIT
