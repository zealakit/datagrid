# Base Components

[English](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/base-components.md) · **Tiếng Việt** · [中文](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/base-components.md)

[Giới thiệu](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.vi-VN.md) · [Prebuilt Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/prebuilt-components.md) · **Base Components** · [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/hooks-and-functions.md) · [Ví dụ](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/examples.md) · [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/api-reference.md)

Trang này giải thích lớp Base Components của Zealakit Data Grid (Zealagrid).

## Base Components cung cấp gì

Base Components là các primitive React headless nhỏ, kết nối một grid instance với DOM của bạn.
Chúng cung cấp cấu trúc, ARIA, focus, keyboard, pointer, clipboard và resize integration mà không áp
đặt layout bảng hay visual design.

- Ứng dụng sở hữu markup, CSS và UI xung quanh.
- Có thể kết hợp với [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/hooks-and-functions.md).
- Dùng cùng `DataGrid` instance và Core engine với Prebuilt Components.
- Không tạo state store hay interaction implementation thứ hai.

## Tham chiếu component

| Component                    | Mô tả                                                                            | Cách dùng thường gặp          |
| ---------------------------- | -------------------------------------------------------------------------------- | ----------------------------- |
| `Grid`                       | Root container; cài keyboard, pointer range và clipboard, cung cấp grid context. | Root của grid.                |
| `GridHeader`                 | Header row group.                                                                | Column headers.               |
| `GridHeaderRow`              | Header row với row ARIA props.                                                   | Header layout.                |
| `GridBody`                   | Body row group.                                                                  | Data rows.                    |
| `GridRow`                    | Data row với row lookup, size state và render state.                             | Row composition.              |
| `GridCell`                   | Cell với identity, selection, editing, focus và ARIA state.                      | Cell rendering.               |
| `GridColumnHeader`           | Column header với column lookup và size state.                                   | Header cells.                 |
| `GridSelectableColumnHeader` | Column header có column-selection interaction.                                   | Spreadsheet headers.          |
| `GridRowHeader`              | Row header với row selection và resize affordance tuỳ chọn.                      | Row gutter.                   |
| `GridCornerHeader`           | Corner/select-all header.                                                        | Header của row-header gutter. |
| `GridColumnResizeHandle`     | Headless column resize handle.                                                   | Custom column resizing.       |
| `GridRowResizeHandle`        | Headless row resize handle.                                                      | Custom row resizing.          |
| `GridEditor`                 | Mount editor đang hoạt động cho cell gần nhất hoặc cell chỉ định.                | Editor slot.                  |
| `DataGridEditor`             | Editor slot độc lập cho một cell cụ thể.                                         | Custom editor overlay.        |

Tất cả Base Components đều public và export từ package root. Context và helper nội bộ không phải
public API.

## Ví dụ composition

```tsx
import {
  createDataGrid,
  Grid,
  GridHeader,
  GridHeaderRow,
  GridColumnHeader,
  GridBody,
  GridRow,
  GridCell,
  GridEditor,
} from "@zealakit/datagrid-react";

type Person = { id: number; name: string; role: string };

const rows: readonly Person[] = [
  { id: 1, name: "Ada", role: "Engineer" },
  { id: 2, name: "Grace", role: "Admiral" },
];

const grid = createDataGrid<Person, number, string>({
  rows,
  columns: [
    { id: "name", getValue: (row) => row.name },
    { id: "role", getValue: (row) => row.role },
  ],
  getRowId: (row) => row.id,
});

export function BaseGrid() {
  return (
    <Grid
      instance={grid}
      as="table"
      rowCount={rows.length + 1}
      columnCount={grid.columns.length}
      aria-label="People"
    >
      <GridHeader as="thead">
        <GridHeaderRow as="tr" rowIndex={1}>
          {grid.columns.map((column, index) => (
            <GridColumnHeader
              key={column.id}
              as="th"
              columnId={column.id}
              columnIndex={index + 1}
              scope="col"
            >
              {String(column.id)}
            </GridColumnHeader>
          ))}
        </GridHeaderRow>
      </GridHeader>
      <GridBody as="tbody">
        {rows.map((row, rowIndex) => (
          <GridRow key={row.id} as="tr" rowId={row.id} rowIndex={rowIndex + 2}>
            {grid.columns.map((column, columnIndex) => (
              <GridCell key={column.id} as="td" columnId={column.id} columnIndex={columnIndex + 1}>
                {({ value, editing }) => (editing ? <GridEditor /> : String(value))}
              </GridCell>
            ))}
          </GridRow>
        ))}
      </GridBody>
    </Grid>
  );
}
```

`Grid` đăng ký container và cài interaction bridge. Các component con đọc cùng instance từ internal
component context; không cần provider hay global singleton.

## Custom UI

- Dùng `as` để chọn table element (`table`, `tr`, `td`, `th`, ...) hoặc `div` với cấu trúc ARIA phù hợp.
- Dùng render-function children trên `GridRow`, `GridColumnHeader`, `GridCell` và `GridRowHeader`
  để render nội dung theo state.
- Dùng `customProps` trên `GridCell` cho thuộc tính theo state. Identity, role, tab stop,
  selection/readonly ARIA, `id` và cell marker do grid quản lý không thể bị override.
- Dùng `className` và `style` để trình bày. Grid không ship CSS bắt buộc hay design system.
- Component forward ref trên React 18 và React 19. `Grid` và `GridCell` kết hợp user ref với ref
  container/cell nội bộ.

```tsx
<GridCell columnId="status">
  {({ value, active, editing }) =>
    editing ? <GridEditor /> : <StatusBadge value={value} active={active} />
  }
</GridCell>;
```

### Thứ tự ưu tiên prop

1. Managed behavior thắng: identity, role, tab stop, selection/readonly ARIA, index, cell marker,
   resize ARIA và managed handler.
2. User event handler chạy trước; managed handler chạy sau trừ khi `preventDefault()` được gọi.
3. `className` và `style` merge; style của user thắng khi trùng thuộc tính.
4. User ref kết hợp với internal ref.
5. Thuộc tính DOM an toàn khác (`aria-label`, `aria-describedby`, `data-*`, ...) được forward.
6. Prop chỉ dành cho component như `as`, `rowId`, `columnId`, `columnIndex`, `customProps` không được
   forward ra DOM.

## Kết hợp với hooks

Dùng hooks trong cùng tree hoặc ở bất kỳ đâu cần instance:

```tsx
import { useDataGridSelection } from "@zealakit/datagrid-react";
import type { DataGrid } from "@zealakit/datagrid-react";

type Person = { id: number; name: string };

function SelectionSummary({ grid }: { grid: DataGrid<Person, number, string> }) {
  const { activeCell, selectedCell } = useDataGridSelection(grid);
  return (
    <p>
      Active: {activeCell ? `${activeCell.rowId}/${activeCell.columnId}` : "none"} · Selected:{" "}
      {selectedCell ? `${selectedCell.rowId}/${selectedCell.columnId}` : "none"}
    </p>
  );
}
```

Xem [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/hooks-and-functions.md) để biết đầy đủ reference và
[ví dụ](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/examples.md) cho composition hoàn chỉnh.

## Chuyển từ Prebuilt

Prebuilt `DataGrid` được ghép từ chính các component này. Chuyển sang Base Components khi cần thay
table root, row structure, header layout, cell content hoặc editor placement. Instance contract không
đổi; bạn cũng có thể trộn Prebuilt và Base UI bằng cách chia sẻ instance từ `onGridReady`.
