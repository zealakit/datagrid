# `@zealakit/datagrid-react`

> [English](https://github.com/zealakit/datagrid/blob/main/packages/react/README.md) · **Tiếng Việt** · [中文](https://github.com/zealakit/datagrid/blob/main/packages/react/README_CN.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Adapter React cho Zealakit Data Grid (Zealagrid). Cung cấp đầy đủ tương tác bảng tính — chọn ô, chọn vùng, chỉnh sửa trực tiếp, điều hướng bàn phím, clipboard TSV/HTML, hoàn tác/làm lại, sắp xếp, lọc, ảo hóa, kéo đổi kích thước — trong khi giữ nguyên quyền kiểm soát dữ liệu, markup, editor và giao diện cho ứng dụng.

Engine lõi (`@zealakit/datagrid`) và `@zealakit/ui-engine` (chỉ dùng cho thông báo live-region và lớp phủ/phím Escape) là các peer dependency cùng với React và React DOM; runtime DOM dùng chung (`@zealakit/datagrid-dom`) là nội bộ và được đóng gói sẵn bên trong gói này.

## Cài đặt

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-react @zealakit/ui-engine
```

Yêu cầu:

- React và React DOM `^18.0.0 || ^19.0.0`
- `@zealakit/ui-engine` `^1.0.0-beta.2` (thông báo trợ năng & quản lý lớp phủ)
- Bundler hoặc Node runtime hỗ trợ ESM
- `@zealakit/datagrid`, `@zealakit/ui-engine`, `react`, và `react-dom` là peer dependencies; `@zealakit/datagrid-dom` là runtime nội bộ được đóng gói sẵn, không cần cài đặt riêng

## Ba cấp độ API

| Cấp độ API | Phù hợp nhất khi |
| --- | --- |
| **Prebuilt Components** | Cần bảng hoạt động ngay với cấu hình tối giản. |
| **Base Components** | Tự dựng layout bảng và tương tác tùy biến (Tailwind, shadcn/ui). |
| **Hooks & Functions** | Tích hợp hành vi grid vào component và logic ứng dụng riêng. |

Cả ba cấp độ dùng chung cùng một instance, Core engine, state và vòng đời. Chuyển từ `DataGrid` sang `Grid` hay hooks không thay đổi mô hình dữ liệu bên dưới.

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

Không hỗ trợ subpath import (`/hooks`, `/components`, `/prebuilt`, `/utils`). Mọi API và type công khai đều được export từ `@zealakit/datagrid-react`.

## Tài liệu

Hãy bắt đầu từ Prebuilt Components, sau đó chuyển sang Base Components hoặc Hooks & Functions khi cần kiểm soát sâu hơn:

1. [Prebuilt Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/prebuilt-components.md) — điểm khởi đầu khuyên dùng
2. [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/base-components.md) — lắp ghép UI bảng tùy biến
3. [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/hooks-and-functions.md) — state, lệnh điều khiển và hành vi nâng cao
4. [Examples](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/examples.md) — ví dụ thực tế cho từng cấp độ API
5. [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md) — phương thức instance, tùy chọn, type và bản đồ phím tắt

Liên quan:

- [Tổng quan kho mã nguồn (VI)](https://github.com/zealakit/datagrid/blob/main/README_VI.md)
- [Kiến trúc Core engine](https://github.com/zealakit/datagrid/blob/main/packages/core/README.md)
- [Hướng dẫn đóng góp](https://github.com/zealakit/datagrid/blob/main/CONTRIBUTING.md)

## Hiển thị dữ liệu không tin cậy

Giá trị ô và tiêu đề luôn được xem là dữ liệu không tin cậy. Các renderer và editor tích hợp luôn hiển thị dưới dạng văn bản thuần (React tự động escape) và không component nào chấp nhận `dangerouslySetInnerHTML`. Adapter không bao giờ tự tạo `href`, `src`, `action` hay `style` từ dữ liệu ô.

Với custom renderer (`cell`, `header`, editor), hãy render giá trị dưới dạng React children, kiểm tra hợp lệ mọi URL (chỉ cho phép `https:`/`mailto:`, chặn `javascript:`) và không chèn HTML từ dữ liệu ô.

Dữ liệu sao chép dán vào Excel/Sheets có thể bị chạy như công thức nếu bắt đầu bằng `=`, `+`, `-` hoặc `@`. Prebuilt `DataGrid` tự động thêm dấu nháy bảo vệ theo mặc định (`features.clipboard.formulaGuard`: `"prefix-quote"` | `"strip"` | `"off"`). Validator và hàm commit nhận `AbortSignal` (`context.signal`) để hủy request mạng khi bản nháp bị ghi đè hoặc hủy.

## Mẹo nhanh cho người mới & AI Agent

- **Memoize `columns`, `features` và các callback** truyền vào `<DataGrid>` (hoặc khai báo hằng số bên ngoài component) để tránh tạo lại instance không cần thiết.
- **Truyền `onCellsChange`** khi bật `clipboard` (cut/paste), `history` (undo/redo) hoặc `fillHandle`.
- **CSS cố định bảng khi kéo đổi kích thước:** Thêm `table-layout: fixed; width: 0; min-width: 100%;` vào `<table>` để độ rộng cột và thanh kéo resize hoạt động chính xác.
- **Tự động ảo hóa (auto-virtualization)** kích hoạt khi `rows.length > 1000`; truyền `features.virtualization: { height: 480, overscan: 5 }` để bật ảo hóa cho tập dữ liệu nhỏ hơn.
- **Xem ứng dụng ví dụ 3 tab** tại [`examples/react`](https://github.com/zealakit/datagrid/tree/main/examples/react) (`pnpm dev:react`) và bộ quy tắc đầy đủ cho AI/pro tại [`skills/datagrid-react.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-react.md).

## Quyền sở hữu dữ liệu

Grid không bao giờ đột biến trực tiếp mảng `rows` của bạn. Cung cấp `rows` và `columns`, cập nhật state của bạn trong `onCellChange`/`onCellsChange`. Các module tích hợp sẵn bao gồm sắp xếp, lọc, tìm kiếm, gom nhóm, cây phân cấp, phân trang, ảo hóa Fenwick, đổi kích thước cột/hàng, clipboard TSV/HTML, lịch sử undo/redo, fill handle và xuất CSV/layout.

## Giấy phép

MIT
