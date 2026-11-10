# @zealakit/data-grid-react

> [English](https://github.com/zealakit/data-grid/blob/main/packages/react/README.md) · **Tiếng Việt** · [中文](https://github.com/zealakit/data-grid/blob/main/packages/react/README_CN.md)

Lưới dữ liệu headless cho React. Bạn viết bảng và các editor; thư viện xử lý state,
điều hướng bàn phím, editing, selection, clipboard và undo/redo.

- **Phiên bản:** `1.0.0-beta.1` (beta)
- **Peer dependency:** React `^18.0.0 || ^19.0.0`
- **Bundle:** chỉ ESM, kèm TypeScript declarations, không có runtime dependencies

---

## 1. Lưới dữ liệu "headless" là gì?

Không có component `<DataGrid />` nào tự render bảng cho bạn. Thay vào đó bạn có:

| Bạn sở hữu                                       | Thư viện sở hữu                                       |
| ------------------------------------------------ | ----------------------------------------------------- |
| `<table>`, `<tr>`, `<td>`, CSS, scroll container | Ô nào đang active, selected hoặc đang được chỉnh sửa  |
| Dữ liệu hàng và nơi lưu trữ                      | Điều hướng bàn phím và di chuyển focus                |
| Các component editor (input, select, date…)      | Vòng đời editing (bắt đầu → validate → commit/cancel) |
| Lưu các giá trị đã commit                        | Selection, range, clipboard plan, undo/redo stack     |

Đó là lý do một lưới có thể trông như bảng tính trong ứng dụng này và như bảng dữ liệu
thường trong ứng dụng khác, mà vẫn hành xử giống nhau.

## 2. Cài đặt

```bash
pnpm add @zealakit/data-grid-react@beta react
```

Core riêng tư (`@zealakit/data-grid-core`) đã được bundle bên trong package này. Không tự
cài nó.

## 3. Quick start (một lưới hoạt động được)

```tsx
import {
  createDataGrid,
  getDataGridColumnHeaderProps,
  getDataGridRowProps,
  useDataGridCell,
  useDataGridContainer,
  useDataGridKeyboard,
} from "@zealakit/data-grid-react";
import type { DataGridColumn } from "@zealakit/data-grid-react";

type Person = { id: number; name: string; role: string };

const rows: Person[] = [
  { id: 1, name: "Ada", role: "Engineer" },
  { id: 2, name: "Grace", role: "Admiral" },
];

const columns: DataGridColumn<Person, number, string>[] = [
  { id: "name", getValue: (row) => row.name },
  { id: "role", getValue: (row) => row.role },
];

// Create ONE instance for the lifetime of the screen — not inside render.
const grid = createDataGrid<Person, number, string>({
  rows,
  columns,
  getRowId: (row) => row.id,
});

function Cell({ row, column }: { row: Person; column: DataGridColumn<Person, number, string> }) {
  const { cellProps } = useDataGridCell(grid, { rowId: row.id, columnId: column.id });

  return <td {...cellProps}>{String(column.getValue(row))}</td>;
}

export function PeopleGrid() {
  const onKeyDown = useDataGridKeyboard(grid);
  const { gridProps } = useDataGridContainer(grid, {
    rowCount: rows.length + 1, // + header row
    columnCount: columns.length,
  });

  return (
    <table {...gridProps} aria-label="People" onKeyDown={onKeyDown}>
      <thead>
        <tr {...getDataGridRowProps({ rowIndex: 1 })}>
          {columns.map((column, index) => (
            <th
              key={column.id}
              {...getDataGridColumnHeaderProps({ columnIndex: index + 1 })}
              scope="col"
            >
              {column.id}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={row.id} {...getDataGridRowProps({ rowIndex: index + 2 })}>
            {columns.map((column) => (
              <Cell key={column.id} row={row} column={column} />
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
```

Nhấn vào một ô, rồi dùng các phím mũi tên. Ô active là tab stop duy nhất trong lưới.

## 4. Mental model (đọc một lần)

1. **Một instance.** `createDataGrid(...)` trả về một object `DataGrid`. Tạo nó một lần, bên
   ngoài các lần render React (module scope hoặc một container sống lâu), rồi truyền xuống.
   Không có provider và không có context.
2. **Ô có identity.** Một ô là `{ rowId, columnId }`. `rowId` đến từ `getRowId`. Không bao
   giờ dùng index của mảng cho state — hàng có thể bị filter, sort hoặc unmount.
3. **Mỗi thứ một cái.** Một lưới có tối đa một ô active, một ô selected, một range và một
   phiên chỉnh sửa. Thay đổi selection sẽ throw khi một edit đang mở: hãy commit hoặc cancel
   trước.
4. **Draft không phải data.** Editing giữ `initialValue` và `draftValue` trên session. Các
   hàng của bạn chỉ thay đổi bên trong `commitEdit` / `commitCellChanges`.
5. **Subscribe, đừng poll.** `useDataGridCell` subscribe vào một ô, nên một edit chỉ rerender
   ô đó. `useDataGridState` dành cho toolbar và status bar.

## 5. Editing

### 5.1 Nối các callback

```ts
const grid = createDataGrid<Person, number, string>({
  rows,
  columns,
  getRowId: (row) => row.id,
  validateEdit: ({ column, value }) =>
    String(value ?? "").trim()
      ? { valid: true }
      : { valid: false, error: `${column.id} is required` },
  commitEdit: ({ row, column, value }) => {
    // Your data, your rules. Mutate the row or replace state — the grid does not care.
    (row as Record<string, unknown>)[String(column.id)] = value;
  },
});
```

`validateEdit` có thể trả về một promise; session hiển thị `validating` / `committing` trong
lúc chờ. `commitEdit` cũng có thể async. Kết quả sẽ bị bỏ nếu session đã thay đổi trong lúc
đó (`superseded`) hoặc đã bị cancel.

### 5.2 Mount editor

`DataGridEditor` chỉ render editor của cột cho ô đang được chỉnh sửa:

```tsx
<td {...cellProps} onDoubleClick={() => grid.beginEdit({ rowId, columnId })}>
  {editing ? <DataGridEditor grid={grid} cell={{ rowId, columnId }} /> : value}
</td>;
```

Hoặc, với Components API, dùng `<GridEditor />` bên trong `<GridCell>` (không cần prop).

### 5.3 Viết custom editor

Một editor là component React bình thường nhận một contract cố định:

```tsx
import { useEffect, useRef } from "react";
import type { DataGridEditorProps } from "@zealakit/data-grid-react";

export function TextEditor({
  value,
  a11y,
  error,
  setValue,
  commit,
  cancel,
  registerFocusTarget,
}: DataGridEditorProps<Person, number, string>) {
  const inputRef = useRef<HTMLInputElement>(null);

  // Tell the adapter which element should get focus (works for portals too).
  useEffect(() => {
    registerFocusTarget(inputRef.current);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <>
      <input
        {...a11y.editorProps} // aria-invalid / aria-busy / aria-describedby
        ref={inputRef}
        value={String(value ?? "")}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Tab") event.stopPropagation(); // Tab stays a grid key
          if (event.key === "Enter") {
            event.preventDefault();
            void commit();
          } else if (event.key === "Escape") {
            event.preventDefault();
            cancel();
          }
        }}
      />
      {error && a11y.errorProps ? <span {...a11y.errorProps}>{String(error.cause)}</span> : null}
    </>
  );
}
```

Các quy tắc giữ contract đơn giản:

- Gọi `registerFocusTarget` với control chính; gọi lại khi focus di chuyển vào một popover,
  và gọi lại khi nó quay về.
- Commit và cancel **một cách tường minh**. Thư viện không bao giờ commit khi blur, khi unmount,
  hay vì một ô trong virtualized cell bị scroll ra khỏi màn hình.
- Dừng propagation cho những phím bạn xử lý; **để Tab đi qua** để commit-and-move vẫn hoạt
  động.
- Với IME, đừng gọi `preventDefault()` trên Enter khi đang composing
  (`event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229`).

Gắn nó theo từng cột bằng `component`:

```ts
const columns: DataGridColumn<Person, number, string>[] = [
  { id: "name", getValue: (row) => row.name, component: TextEditor },
];
```

## 6. Selection và range

```ts
grid.selectCell({ rowId: 1, columnId: "name" }); // active + selected
grid.selectCell(null); // clear
grid.setRange(anchor, focus); // rectangular range
grid.extendRange(cell); // grow from the anchor
grid.clearRange();
```

- **Bàn phím:** `Shift` + phím mũi tên mở rộng range; phím mũi tên thường và `Tab` thu gọn nó.
- **Pointer:** `useDataGridRangeSelection(grid)` trả về `selectionProps.onPointerDown` — spread
  nó lên cùng element với keyboard handler để bật chọn bằng kéo.
- **Đọc nó:** `useDataGridRange(grid)` trả về range đã resolve
  (`rowStart`, `rowEnd`, `columnStart`, `columnEnd`, các hướng) hoặc `null`.
- Các lệnh range sẽ throw khi một edit đang mở. Không có auto-scroll hay overlay: việc render
  highlight range là việc của bạn (`cellProps["aria-selected"]` đã đúng sẵn).

## 7. Clipboard (copy / cut / paste)

```tsx
const { clipboardProps } = useDataGridClipboard(grid, {
  onResult: (result) => setStatus(result.status), // "copied" | "cut" | "pasted" | "failed"
});

<table {...gridProps} {...clipboardProps} onKeyDown={onKeyDown} />;
```

Paste cần thêm một callback, vì chỉ bạn mới có thể ghi vào các hàng:

```ts
const grid = createDataGrid({
  /* ... */
  validateCellChange: (change) => ({ valid: true }), // optional, per pasted cell
  commitCellChanges: (changes) => {
    // All changes in one batch — keep it atomic in your store.
    for (const change of changes) apply(change.row, change.column.id, change.value);
  },
});
```

Ghi chú: format là text TSV (`text/plain`); cut chụp payload trước, rồi xoá nguồn trong một
batch; ô paste rỗng đến dưới dạng `null`; copy/cut/paste bên trong editor được để cho browser
xử lý.

## 8. Undo / redo

```ts
const grid = createDataGrid({ /* ... */ history: { enabled: true, limit: 100 } });
```

`useDataGridKeyboard` đã map `Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z` và `Ctrl+Y`. Hiển thị state bằng:

```ts
const { canUndo, canRedo, undoDepth, redoDepth } = useDataGridHistory(grid);
```

Một edit, cut hoặc paste thành công = một history entry. Các thao tác thất bại, bị cancel và
no-op không được ghi lại. Undo/redo đi qua `commitCellChanges` và **không validate lại**; nếu
giá trị đã thay đổi bên ngoài lưới, thao tác bị từ chối thay vì ghi đè. History chỉ nằm trong
bộ nhớ, và không có action `undo()` / `redo()` lập trình được — `grid.clearHistory()` là lệnh
history duy nhất.

## 9. Bàn phím tham khảo

| Phím                                | Hành động                                             |
| ----------------------------------- | ----------------------------------------------------- |
| Phím mũi tên                        | Di chuyển ô active (kẹp ở biên)                       |
| `Tab` / `Shift+Tab`                 | Commit, rồi di chuyển sang phải/trái (kẹp)            |
| `Enter` / `Shift+Enter`             | Bắt đầu chỉnh sửa, hoặc commit và di chuyển xuống/lên |
| `F2`                                | Bắt đầu chỉnh sửa                                     |
| Ký tự in được                       | Bắt đầu chỉnh sửa với ký tự đó làm draft              |
| `Escape`                            | Cancel edit                                           |
| `Shift` + phím mũi tên              | Mở rộng range                                         |
| `Ctrl/Cmd+Z` / `Shift+Z` / `Ctrl+Y` | Undo / redo                                           |

`Tab` cố ý ở lại bên trong lưới. Đó là một tradeoff về accessibility — hãy ghi lại nó, hoặc
cung cấp một control "thoát lưới" rõ ràng nếu người dùng của bạn cần.

## 10. Accessibility

Các hook phát ra các thuộc tính ARIA; bạn cung cấp tên và cấu trúc:

```tsx
const { gridProps } = useDataGridContainer(grid, { rowCount, columnCount }); // role="grid", tabIndex=-1
<tr {...getDataGridRowProps({ rowIndex })} />                                // role="row"
<th {...getDataGridColumnHeaderProps({ columnIndex })} />                    // role="columnheader"
<td {...cellProps} />                                                        // role="gridcell", aria-selected, tabIndex
```

- Focus là **DOM focus thật với roving tab index** — không phải `aria-activedescendant`. Ô
  active có `tabIndex=0`; lưới chỉ là fallback lập trình.
- Gán `aria-label` cho lưới; chỉ truyền `rowCount`/`columnCount` khi bạn biết chúng (chúng bao
  gồm hàng/cột header).
- Editor nhận `a11y.editorProps` (invalid/busy/describedby) và `a11y.errorProps` cho thông báo
  lỗi. Label và message vẫn là của bạn.
- Không phát ra `aria-disabled` / `aria-readonly`: chưa có capability model.
- Khi một ô đang focus bị unmount (virtualization), adapter khôi phục focus về một bản
  duplicate hoặc về grid container.

## 11. Virtualization

Thư viện không có virtualizer. Nó chỉ phối hợp với virtualizer của bạn:

```ts
const grid = createDataGrid({
  /* ... */
  virtualization: {
    scrollToCell: ({ cell, reason }) => window.scrollTo(...), // called only for unmounted cells
    focusTimeoutMs: 1000,
  },
});
```

Render một cửa sổ hàng, key các ô theo `{ rowId, columnId }`, và để `scrollToCell` đưa target
vào tầm nhìn trước khi adapter focus nó. Nếu ô đang được chỉnh sửa bị unmount, session và draft
vẫn sống; mount lại editor sẽ khôi phục focus.

## 12. Components API (tuỳ chọn)

Thích tự viết markup? Cứ tiếp tục. Để ít boilerplate hơn, package có sẵn các component headless
trên cùng instance:

```tsx
<Grid grid={grid} as="table" rowCount={rows.length + 1} columnCount={2} aria-label="People">
  <GridHeader as="thead">
    <GridHeaderRow as="tr" rowIndex={1}>
      <GridColumnHeader as="th" columnId="name" columnIndex={1}>
        Name
      </GridColumnHeader>
    </GridHeaderRow>
  </GridHeader>
  <GridBody as="tbody">
    {rows.map((row, index) => (
      <GridRow key={row.id} as="tr" rowId={row.id} rowIndex={index + 2}>
        <GridCell as="td" columnId="name" columnIndex={1}>
          {({ value, editing }) => (editing ? <GridEditor /> : String(value))}
        </GridCell>
      </GridRow>
    ))}
  </GridBody>
</Grid>;
```

`Grid` cũng cài đặt keyboard bridge, pointer range selection và clipboard event cho subtree của
nó. Các component khác: `GridRowHeader`, `GridSelectableColumnHeader`, `GridCornerHeader`,
`GridColumnResizeHandle`, `GridRowResizeHandle`.

## 13. API cheatsheet

### `DataGrid` (được trả về bởi `createDataGrid`)

| Nhóm       | Các member                                                                                                                          |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| State      | `getState()`, `subscribe()`, `subscribeCell()`                                                                                      |
| Selection  | `selectCell()`, `getRange()`, `setRange()`, `extendRange()`, `replaceRange()`, `collapseRange()`, `clearRange()`, `isCellInRange()` |
| Editing    | `beginEdit()`, `updateDraft()`, `commitEdit()`, `cancelEdit()`                                                                      |
| Hàng/cột   | `selectRow()`, `selectRows()`, `selectColumn()`, `selectColumns()`, `selectAll()`                                                   |
| Header     | `getHeaderConfig()`, `getRowHeaderLabel()`, `getColumnHeaderLabel()`                                                                |
| Kích thước | `getColumnSize()`, `getRowSize()`, `setColumnWidth()`, `setRowHeight()`, resize sessions                                            |
| History    | `clearHistory()`                                                                                                                    |
| Vòng đời   | `dispose()`                                                                                                                         |

### Hooks

| Hook                            | Trả về                                                       |
| ------------------------------- | ------------------------------------------------------------ |
| `useDataGridState`              | `{ activeCell, selectedCell, range, editing, version }`      |
| `useDataGridSelection`          | `{ activeCell, selectedCell, range }`                        |
| `useDataGridEditing`            | phiên chỉnh sửa hoặc `null`                                  |
| `useDataGridCell`               | `{ active, selected, editing, cellProps }`                   |
| `useDataGridRange`              | range đã resolve hoặc `null`                                 |
| `useDataGridKeyboard`           | handler `onKeyDown`                                          |
| `useDataGridRangeSelection`     | `{ selectionProps }`                                         |
| `useDataGridClipboard`          | `{ clipboardProps }`                                         |
| `useDataGridHistory`            | `{ enabled, limit, canUndo, canRedo, undoDepth, redoDepth }` |
| `useDataGridColumnSize/RowSize` | `{ width/height, minWidth, maxWidth, resizing }`             |
| `useDataGridHeaderConfig`       | `{ showRowHeaders, showColumnHeaders, rowHeaderWidth, … }`   |

### Tuỳ chọn `createDataGrid`

| Tuỳ chọn             | Bắt buộc | Mục đích                                                  |
| -------------------- | -------- | --------------------------------------------------------- |
| `rows`               | có       | Hàng do ứng dụng sở hữu                                   |
| `columns`            | có       | `{ id, getValue, component?, minWidth?, maxWidth? }`      |
| `getRowId`           | có       | ID hàng ổn định và duy nhất                               |
| `validateEdit`       | không    | Chạy trước commit (sync hoặc async)                       |
| `commitEdit`         | không    | Ghi một giá trị đã commit                                 |
| `validateCellChange` | không    | Validate theo từng ô cho dữ liệu được paste/cut           |
| `commitCellChanges`  | không    | Một lần ghi batch nguyên tử cho clipboard và undo/redo    |
| `history`            | không    | `{ enabled, limit }`                                      |
| `virtualization`     | không    | `{ scrollToCell, focusTimeoutMs }`                        |
| `sizing`             | không    | Kích thước mặc định/ban đầu, ràng buộc, callback thay đổi |
| `headers`            | không    | Label và kích thước header hàng/cột                       |

### Prop của editor (`DataGridEditorProps`)

`value`, `initialValue`, `session`, `row`, `column`, `error`, `a11y`, `setValue`, `commit`,
`cancel`, `registerFocusTarget`.

## 14. Lỗi thường gặp

| Triệu chứng                    | Nguyên nhân                                                           |
| ------------------------------ | --------------------------------------------------------------------- |
| Selection mất sau khi filter   | Hàng bị key lại theo index — dùng `getRowId` ổn định                  |
| Lưới rerender mỗi lần gõ phím  | Dùng `useDataGridState` quá rộng trong các ô — dùng `useDataGridCell` |
| Editor đóng nhưng không lưu gì | Thiếu callback `commitEdit`, hoặc nó không ghi vào hàng               |
| `Escape` đóng cả dialog        | Editor không gọi `stopPropagation()`                                  |
| Tab nhảy ra khỏi layout lưới   | Editor gọi `preventDefault()` trên Tab — hãy để Tab đi qua            |
| Paste không làm gì             | Thiếu `commitCellChanges` (paste không thể tự ghi thay bạn)           |
| Hai lưới tranh nhau focus      | Một instance được render ở hai nơi — hãy tạo một cái cho mỗi màn hình |

## 15. Không bao gồm (theo thiết kế)

Fill handle, clipboard rich/HTML/Excel, sorting/filtering (dữ liệu vẫn là của bạn), formula
engine, virtualizer tích hợp, styled component, capability model read-only/disabled, history
cộng tác hoặc lưu bền, adapter Vue/Svelte (dự kiến).

## 16. Phát triển

```bash
pnpm install
pnpm test        # Vitest, includes adapter behaviour
pnpm e2e         # Playwright chạy trên app development
pnpm build       # Rslib build + bundled declarations
```

Mọi tính năng trong hướng dẫn này đều có test của adapter và bộ test trình duyệt bao phủ, gồm
custom editor, range selection, clipboard, history, header, resizing và virtual window do ứng dụng
tự quản lý.

## Giấy phép

MIT
