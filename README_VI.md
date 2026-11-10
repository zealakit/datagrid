# Data Grid

> [English](https://github.com/zealakit/data-grid/blob/main/README.md) · **Tiếng Việt** · [中文](https://github.com/zealakit/data-grid/blob/main/README_CN.md)

Một thư viện data grid headless nhỏ gọn cho React. **Bạn tự render bảng** — markup, style, editor
và vùng cuộn là của bạn. Thư viện lo phần hành vi: state, bàn phím, chỉnh sửa, chọn, clipboard
và lịch sử.

```tsx
import {
  createDataGrid,
  useDataGridCell,
  useDataGridContainer,
  useDataGridKeyboard,
} from "@zealakit/data-grid-react";

const grid = createDataGrid({ rows, columns, getRowId: (row) => row.id });

function Cell({ rowId, columnId }) {
  const { cellProps } = useDataGridCell(grid, { rowId, columnId });
  return <td {...cellProps}>{/* your content */}</td>;
}
```

## Vì sao chọn thư viện này

- **Định danh ổn định.** Ô được xác định bằng `{ rowId, columnId }`, không bao giờ bằng chỉ số
  mảng, nên khi lọc, sắp xếp hay ảo hoá, ô đang chọn và đang sửa vẫn đúng.
- **Một state machine.** Mỗi grid chỉ có một ô active, một vùng chọn và một phiên chỉnh sửa.
  Không có state trùng lặp phải đồng bộ.
- **Chỉnh sửa tường minh.** Validation chạy trước khi commit; bản nháp không bao giờ ghi vào rows
  của bạn; không có gì được commit khi blur hay unmount.
- **Cập nhật theo từng ô.** Subscription theo từng ô: một lần sửa chỉ rerender ô đó, không
  rerender cả grid.
- **Accessible mặc định.** `role="grid"`, roving tab index, focus thật, các ARIA prop được sinh
  ra từ dữ liệu bạn cung cấp.
- **Headless.** Không CSS, không table component, không thư viện editor, không phụ thuộc
  virtualizer.

## Packages

| Package                      | Trạng thái                   | Là gì                                                |
| ---------------------------- | ---------------------------- | ---------------------------------------------------- |
| `@zealakit/data-grid-react`  | Public beta (`1.0.0-beta.1`) | React adapter — gói bạn cài đặt                      |
| `@zealakit/data-grid-core`   | Private                      | Engine không phụ thuộc framework, bundle vào adapter |
| `@zealakit/data-grid-vue`    | Planned                      | Khung adapter Vue                                    |
| `@zealakit/data-grid-svelte` | Planned                      | Khung adapter Svelte                                 |

## Cài đặt

```bash
pnpm add @zealakit/data-grid-react@beta react
```

React là peer dependency (`^18 || ^19`). Core đã được bundle — không cài riêng.

## Tài liệu

| Hướng dẫn                                                                                                                                                        | Ngôn ngữ   |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| [React guide & API](https://github.com/zealakit/data-grid/blob/main/packages/react/README.md)                                                                    | English    |
| [Hướng dẫn React & API](https://github.com/zealakit/data-grid/blob/main/packages/react/README_VI.md)                                                             | Tiếng Việt |
| [React 使用指南与 API](https://github.com/zealakit/data-grid/blob/main/packages/react/README_CN.md)                                                              | 中文       |
| [Cấu trúc bên trong Core (dành cho contributor)](https://github.com/zealakit/data-grid/blob/main/packages/core/README.md)                                        | Tiếng Anh  |
| [Đóng góp](https://github.com/zealakit/data-grid/blob/main/CONTRIBUTING.md) · [Benchmarks](https://github.com/zealakit/data-grid/blob/main/benchmarks/README.md) | Tiếng Anh  |

Bắt đầu với hướng dẫn React để làm theo từng bước, sau đó dùng bảng tra API của nó như tài liệu
tham khảo. Hướng dẫn Core giải thích điều gì diễn ra bên dưới và vì sao.

## Trạng thái

Beta: API React đã đầy đủ tính năng cho chỉnh sửa, chọn, clipboard và lịch sử, và đã được kiểm
chứng với React 19 và 18 cùng TypeScript 7 và 5.9. Chưa có gì được publish lên `latest`; xem
[mức sẵn sàng phát hành](https://github.com/zealakit/data-grid/blob/main/RELEASE_READINESS.md).
Fill handle, định dạng clipboard rich/Excel, lịch sử cộng tác và adapter Vue/Svelte chưa được
triển khai.

## License

MIT
