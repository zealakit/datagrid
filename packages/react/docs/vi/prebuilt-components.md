# Thành phần dựng sẵn (Prebuilt Components)

[English](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/prebuilt-components.md) · **Tiếng Việt** · [中文](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/prebuilt-components.md)

[Giới thiệu](https://github.com/zealakit/datagrid/blob/main/packages/react/README_VI.md) · **Prebuilt Components** · [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/base-components.md) · [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/hooks-and-functions.md) · [Ví dụ](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/examples.md) · [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/api-reference.md)

Trang này giải thích lớp Prebuilt Components của Zealakit Data Grid (Zealagrid).

## Vì sao bắt đầu tại đây

`DataGrid` là lớp dựng sẵn. Nó render một grid hoàn chỉnh, cài các tương tác chuẩn, cung cấp editor
mặc định và expose instance bên dưới khi cần kiểm soát sâu hơn.

Đây là lớp composition, không phải engine riêng:

- Dùng cùng instance `DataGrid` và Core engine với Base Components và hooks.
- Ghép Base Components cho table, row, cell, header, editor và resize handle.
- Tái sử dụng editing, selection, keyboard, clipboard, history, sizing và focus hiện có.
- Vẫn hỗ trợ custom cell, header, editor, row props và empty state.

## Ví dụ nhanh

```tsx
import { useState } from "react";
import { DataGrid } from "@zealakit/datagrid-react";
import type { DataGridCellChange, DataGridColumns } from "@zealakit/datagrid-react";

type Person = { id: number; name: string; role: string };

const columns = [
  { id: "name", header: "Name", accessorKey: "name", type: "text", editable: true },
  { id: "role", header: "Role", accessorKey: "role", type: "text" },
] satisfies DataGridColumns<Person>;

export function PeopleGrid() {
  const [rows, setRows] = useState<Person[]>([
    { id: 1, name: "Ada", role: "Engineer" },
    { id: 2, name: "Grace", role: "Admiral" },
  ]);

  const applyChange = (change: DataGridCellChange<Person, number, string>) => {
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
      onCellChange={applyChange}
      aria-label="People"
    />
  );
}
```

Editing được bật tự động khi có cột `editable` và writer như `onCellChange`. Thêm
`features={{ editing: false }}` hoặc `editable={false}` để giữ grid read-only.

## Cấu hình

| Option                               | Mô tả                                                                    |
| ------------------------------------ | ------------------------------------------------------------------------ |
| `rows`                               | Dữ liệu hàng do ứng dụng kiểm soát. Grid không mutate.                   |
| `columns`                            | Định nghĩa cột (xem bên dưới).                                           |
| `getRowId`                           | Trả về ID hàng ổn định, duy nhất. Bắt buộc ở managed mode.               |
| `features`                           | Bật selection, editing, clipboard, history và feature trình bày.         |
| `editingBehavior`                    | Tuỳ chọn double-click edit và policy dismiss ngoài cell.                 |
| `contextMenu`                        | Composition context menu Prebuilt; ứng dụng render nội dung menu.        |
| `frozenLayout`                       | Opt-in sticky hàng/cột đầu, header và gutter số hàng.                    |
| `editable`                           | Alias tiện dụng cho `features.editing`. Nếu có cả hai, `features` thắng. |
| `clipboard`                          | Alias cho `features.clipboard`.                                          |
| `history`                            | Alias cho `features.history`.                                            |
| `onCellChange`                       | Ghi một edit đã commit vào dữ liệu ứng dụng.                             |
| `onCellsChange`                      | Ghi batch atomic cho cut, paste, clear, undo và redo.                    |
| `onGridReady`                        | Nhận instance bên dưới một lần cho mỗi instance.                         |
| `defaultActiveCell`                  | Active cell ban đầu, hoặc `"first"`. Chỉ áp dụng một lần.                |
| `rowProps`                           | Thuộc tính an toàn cho từng data row.                                    |
| `getRowHeader`                       | Nội dung row header tuỳ chỉnh; element vẫn do grid quản lý.              |
| `emptyState`                         | Nội dung empty tuỳ chỉnh, mặc định "No rows"/"No columns".               |
| `instance`                           | Render instance bên ngoài; xem Instance bên ngoài.                       |
| `className`/`style`/table attributes | Thuộc tính trình bày và accessibility. ARIA table do grid quản lý thắng. |

Rows và columns là controlled. Thay chúng immutably; grid gọi `updateView` sau khi editing session
đóng.

### Editing behavior

`editingBehavior` là opt-in: bật edit bằng double-click và dismiss session khi click ra ngoài editor
hoặc sang cell khác. Không commit khi scroll/unmount; commit thất bại giữ nguyên draft và selection.

```tsx
<DataGrid
  editingBehavior={{
    startOnDoubleClick: true,
    dismiss: { outsideClick: "commit", cellClick: "commit" },
  }}
/>;
```

Policy là `"none"` (mặc định), `"commit"` hoặc `"cancel"`. `cellClick: "commit"` chỉ chuyển selection
sau khi commit thành công. Editor root có `data-datagrid-editor` được miễn dismiss; custom portal có
thể dùng `dismiss.isExempt(target)`. Form control cấp trang (ví dụ ô search toolbar) không được miễn.

### Context menu

`contextMenu` là opt-in, tái sử dụng `useDataGridContextMenu`. Adapter quản lý mở bằng chuột/bàn phím
(Shift+F10 / ContextMenu), positioning, focus, outside dismissal, capability, built-in action và
execute. Ứng dụng render nội dung menu bằng `render` và spread `getItemProps(action)` cho từng item.
`onResult` dùng cho notification của ứng dụng. Cấu hình này cũng dùng được với external instance.

### Frozen layout

`frozenLayout` bật sticky cho các hàng/cột leading. Adapter đọc view visible và sizing hiện tại nên
offset cập nhật khi resize, reorder hoặc ẩn cột. Adapter chỉ áp sticky position/z-index cho header,
data cell, row-header gutter và corner; background, border, shadow, scroll container vẫn do ứng dụng
sở hữu.

```tsx
<DataGrid frozenLayout={{ frozenColumns: 1 }} ... />
```

`frozenRows` là số hàng dữ liệu đầu; `frozenColumns` là số cột visible đầu. `rowHeaderWidth` và
`columnHeaderHeight` override kích thước header khi markup tuỳ chỉnh. Element frozen có marker
`data-frozen-column`, `data-frozen-row`, `data-frozen-region`, `data-frozen-gutter` cho CSS ứng dụng.

## Định nghĩa cột

`DataGridColumns<TRow>` nhận accessor column (`accessorKey`) hoặc computed column (`getValue`).

| Type      | Giá trị                | Hiển thị/editor mặc định       |
| --------- | ---------------------- | ------------------------------ |
| `text`    | `string`               | Text input                     |
| `number`  | `number`               | Numeric input                  |
| `select`  | Giá trị option thực tế | Native select; dùng `options`  |
| `date`    | Chuỗi ISO `YYYY-MM-DD` | Date input; không đổi timezone |
| `boolean` | `boolean`              | Checkbox                       |
| `custom`  | Bất kỳ                 | Cần `editor` tuỳ chỉnh để edit |

Các option cột hỗ trợ:

- `header` — string hoặc render function `{ column, columnIndex }`.
- `cell` — custom cell renderer.
- `formatValue` — formatter hiển thị.
- `editor` — custom editor component.
- `editable` — boolean hoặc predicate theo cột.
- `validate` — validator đồng bộ hoặc bất đồng bộ.
- `options` — giá trị hoặc object `{ value, label, disabled? }` cho select.
- `cellProps` / `headerProps` — thuộc tính an toàn hoặc function của render context.
- `width`, `minWidth`, `maxWidth` — giá trị sizing ban đầu.
- `clipboardCodec` — hàm serialize/parse TSV tuỳ chọn.
- `meta` — metadata của ứng dụng; grid không đọc.

```tsx
type User = {
  id: string;
  name: string;
  age: number;
  status: "active" | "inactive";
  joined: string;
  active: boolean;
};

const columns = [
  { id: "name", header: "Name", accessorKey: "name", type: "text", editable: true },
  { id: "age", header: "Age", accessorKey: "age", type: "number", editable: true },
  {
    id: "status",
    header: "Status",
    accessorKey: "status",
    type: "select",
    options: ["active", "inactive"] as const,
    editable: true,
  },
  { id: "joined", header: "Joined", accessorKey: "joined", type: "date", editable: true },
  { id: "active", header: "Active", accessorKey: "active", type: "boolean", editable: true },
] satisfies DataGridColumns<User>;
```

## Tuỳ biến

Các snippet trong mục này là fragment: giả sử đã có type `User` và `columns` từ ví dụ trên, cùng
`rows` và các writer `saveCell`/`saveBatch` trong scope.

### Cell và header

```tsx
const columns = [
  {
    id: "status",
    header: ({ columnIndex }) => <span>Status ({columnIndex})</span>,
    accessorKey: "status",
    type: "select",
    options: ["active", "inactive"] as const,
    cell: ({ value }) => <span className={`status status-${String(value)}`}>{String(value)}</span>,
    headerProps: { className: "status-header" },
    cellProps: ({ selected }) => ({ className: selected ? "is-selected" : "" }),
  },
] satisfies DataGridColumns<User>;
```

Grid sở hữu cell/header element, identity, selection, focus và resize. Nội dung `cell`/`header` chỉ
thay phần hiển thị. ARIA, role, tab stop và identity do grid quản lý không thể bị thay bằng
`cellProps`/`headerProps`.

### Editor tuỳ chỉnh

```tsx
import { useEffect, useRef } from "react";
import type { DataGridColumnEditorProps } from "@zealakit/datagrid-react";

function NameEditor({
  value,
  setValue,
  commit,
  cancel,
  registerFocusTarget,
  a11y,
  error,
}: DataGridColumnEditorProps<User, string>) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    registerFocusTarget(inputRef.current);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <>
      <input
        {...a11y.editorProps}
        ref={inputRef}
        value={value ?? ""}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            event.stopPropagation();
            void commit();
          } else if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            cancel();
          }
        }}
      />
      {error && a11y.errorProps ? <span {...a11y.errorProps}>{String(error.cause)}</span> : null}
    </>
  );
}

const columns = [
  { id: "name", accessorKey: "name", type: "text", editable: true, editor: NameEditor },
] satisfies DataGridColumns<User>;
```

Editor commit và cancel tường minh. Thư viện không commit khi blur, unmount hoặc scroll. Giữ Tab cho
grid navigation; chỉ stop propagation với phím editor xử lý.

### Validation và formatter

```tsx
const columns = [
  {
    id: "name",
    accessorKey: "name",
    type: "text",
    editable: true,
    formatValue: (value) => value.toUpperCase(),
    validate: ({ value }) => (String(value ?? "").trim() ? true : "Name is required"),
  },
] satisfies DataGridColumns<User>;
```

`validate` chạy sau validation kiểu mặc định và trước commit. Có thể trả boolean, string lỗi,
`{ valid, error }` hoặc promise.

### Row và empty state

```tsx
<DataGrid
  rows={rows}
  columns={columns}
  getRowId={(row) => row.id}
  rowProps={({ rowIndex }) => ({ className: rowIndex % 2 ? "row-odd" : "row-even" })}
  getRowHeader={({ row }) => <strong>{row.name}</strong>}
  emptyState={<span>No people yet</span>}
  aria-label="People"
/>;
```

## Cập nhật dữ liệu và callback

- Giữ dữ liệu trong React state hoặc store khác; render rows hiện tại vào `DataGrid`.
- `onCellChange(change)` xử lý một edit đã commit.
- `onCellsChange(changes)` xử lý batch atomic cho cut, paste, clear, undo, redo.
- Cập nhật rows immutably. Managed grid gọi `updateView` sau khi session đóng.
- Khi editing session mở, row/column update được defer để draft không bị invalid bởi immutable row.
- Thay đổi feature ảnh hưởng capability sẽ recreate managed instance sau khi edit kết thúc. History
  không được migrate qua recreation.
- `onGridReady` expose cùng instance type do `createDataGrid` trả về.

## Feature

| Feature          | Mặc định                          | Yêu cầu                                             |
| ---------------- | --------------------------------- | --------------------------------------------------- |
| `selection`      | `"cell"`                          | —                                                   |
| `editing`        | bật khi có cột editable và writer | `onCellChange` hoặc `onCellsChange`                 |
| `clipboard`      | tắt                               | selection; cut/paste cần editing và `onCellsChange` |
| `history`        | tắt                               | `onCellsChange`; `limit: 0` tắt                     |
| `columnResizing` | tắt                               | kéo cạnh phải header hoặc bất kỳ cell nào            |
| `rowResizing`    | tắt                               | tự bật row headers; kéo cạnh dưới cell hoặc row head |
| `rowHeaders`     | `false` trừ khi row resizing      | —                                                   |

```tsx
<DataGrid
  rows={rows}
  columns={columns}
  getRowId={(row) => row.id}
  features={{ selection: "range", clipboard: true, history: true, columnResizing: true }}
  onCellChange={saveCell}
  onCellsChange={saveBatch}
/>;
```

`editable`, `clipboard`, `history` là alias ngắn cho các field `features` tương ứng. Nếu có cả hai,
giá trị `features` tường minh thắng.

Feature ảnh hưởng capability (`selection`, `editing`, `clipboard`, `history`) cố định cho instance.
Feature trình bày (`columnResizing`, `rowResizing`, `rowHeaders`) cập nhật không cần recreation.

## Instance bên ngoài

Snippet này giả sử `rows`, `columns` và `NameEditor` đã có trong scope.

Dùng `instance` khi ứng dụng sở hữu lifecycle:

```tsx
const grid = createDataGrid({
  rows,
  columns: [
    { id: "name", getValue: (row) => row.name, component: NameEditor },
    { id: "role", getValue: (row) => row.role },
  ],
  getRowId: (row) => row.id,
  history: { limit: 100 },
});

<DataGrid instance={grid} features={{ columnResizing: true }} aria-label="People" />;
```

Quy tắc external mode:

- Ứng dụng tạo và dispose instance. `DataGrid` không bao giờ dispose instance.
- Instance sở hữu rows, columns, capability, editing, history và data updates.
- `features` chỉ nhận feature trình bày (`columnResizing`, `rowResizing`, `rowHeaders`).
- `onCellChange`, `onCellsChange`, `getRowId`, `rows`, `columns`, `defaultActiveCell` và alias
  feature managed không hợp lệ trong external mode.
- External mode render core column của instance với header humanize và editor của instance. Cần custom
  cell/header bên ngoài thì dùng [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/base-components.md).

## Khi nào chuyển sang cấp thấp hơn

Chuyển sang [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/base-components.md) khi cần DOM structure khác hoặc thay row, cell,
header, table root. Chuyển sang [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/hooks-and-functions.md) khi toàn bộ UI là custom
hoặc khi xây toolbar, menu, editor hay integration quanh cùng instance.

Không cần migrate dữ liệu hay tạo instance khác: `DataGrid` expose cùng instance qua `onGridReady`,
và external mode dùng cùng contract `createDataGrid`.
