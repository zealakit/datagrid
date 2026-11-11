# @zealakit/datagrid-react

> [English](https://github.com/zealakit/data-grid/blob/main/packages/react/README.md) · **Tiếng Việt** · [中文](https://github.com/zealakit/data-grid/blob/main/packages/react/README_CN.md)

Adapter React headless của Zealakit Data Grid. Bạn viết bảng và các editor; thư viện xử lý state,
điều hướng bàn phím, editing, selection, clipboard và undo/redo.

- **Phiên bản:** `1.0.0`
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
npm install @zealakit/datagrid-react
```

Core riêng tư (`@zealakit/datagrid-core`) đã được bundle bên trong package này, nên chỉ cần cài
adapter. React là peer dependency (`^18 || ^19`) — ứng dụng của bạn đã có sẵn.

## 3. Quick start (một lưới hoạt động được)

```tsx
import {
  createDataGrid,
  getDataGridColumnHeaderProps,
  getDataGridRowProps,
  useDataGridCell,
  useDataGridContainer,
  useDataGridKeyboard,
} from "@zealakit/datagrid-react";
import type { DataGridColumn } from "@zealakit/datagrid-react";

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
import type { DataGridEditorProps } from "@zealakit/datagrid-react";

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

## 6. Capability và chế độ read-only

Mọi capability mặc định bật, nên app hiện tại giữ nguyên hành vi.

```ts
const grid = createDataGrid({
  rows,
  columns,
  getRowId: (row) => row.id,
  capabilities: {
    editable: false,
    selectable: true,
    rangeSelectable: false,
    clipboard: { copy: true, cut: false, paste: false },
  },
  isCellEditable: ({ row, columnId }) => row.ownerId === currentUserId,
});
```

```ts
grid.getCapabilities(); // { editable, selectable, rangeSelectable, clipboard }
grid.isCellEditable({ rowId, columnId });
```

Quy tắc:

- `editable: false` chặn beginEdit, keyboard edit, draft/commit, cut/paste/clear, undo/redo.
  Navigation, selection và copy vẫn dùng được.
- `isCellEditable` chỉ chạy khi `editable` true; nhận row/rowId/columnId hiện tại; lỗi throw
  được coi là không editable. Không cache kết quả.
- `selectable: false` chặn selection bằng pointer/keyboard, range và header selection.
- `rangeSelectable: false` vẫn cho chọn một ô nhưng chặn Shift+Arrow, drag range, Shift+Click
  range và select-all header.
- Clipboard độc lập: copy không cần edit; grid read-only vẫn copy được nhưng cut/paste/clear bị
  chặn.
- Thao tác bị chặn trả kết quả tường minh (`not-editable`, `disabled`). Cut/paste/clear có
  target hỗn hợp sẽ chặn cả batch, không ghi một phần.
- Undo/redo bị chặn khi grid read-only hoặc có cell target không editable; stack không đổi.
- Capability cố định sau khi tạo instance. Per-cell editability được đánh giá lại theo view;
  `updateView` sẽ cancel session nếu cell mất quyền edit.
- Cell read-only phát `aria-readonly`, không dùng `aria-disabled`; container cũng vậy khi
  `editable: false`.

## 7. Selection và range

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

### 7.1 Kích hoạt ô: một click hay double-click

```ts
const grid = createDataGrid({
  rows,
  columns,
  getRowId: (row) => row.id,
  cellActivationMode: "double-click", // mặc định: "single-click"
});
```

- `single-click` giữ hành vi cũ: pointer-down kích hoạt ô và bắt đầu range.
- `double-click`: click đơn không đổi active cell/selection/range/focus; native `dblclick`
  mới kích hoạt ô.
- Kích hoạt không phải chỉnh sửa; double-click không tự mở editor. Dùng `F2`, `Enter`,
  type-to-edit hoặc entry editor do ứng dụng quyết định.
- Keyboard navigation luôn hoạt động, không phụ thuộc mode.
- Click ô đang active là state-neutral trong double-click mode.
- Nội dung tương tác (`input`, `button`, `a`, contenteditable…) không kích hoạt ô.
- Shift+Click vẫn mở rộng range ngay; drag chỉ bắt đầu khi pointer đi sang ô khác.
- Mode cố định khi tạo grid; tạo instance mới nếu muốn đổi. Dùng native browser double-click,
  không có timer/global listener.

## 8. Dynamic data view (hàng và cột)

Instance lưới được giữ lâu dài. Khi dữ liệu thay đổi, cập nhật view thay vì tạo lại lưới:

```ts
const result = grid.updateView({ rows: visibleRows });
// {
//   status: "updated" | "unchanged",
//   selection: "preserved" | "clamped" | "cleared",
//   editing: "preserved" | "cancelled",
//   version: number
// }
```

Có thể cập nhật chỉ hàng, chỉ cột, hoặc cả hai; dimension bị bỏ qua được giữ nguyên. ID trùng
ném lỗi trước khi state thay đổi, nên update lỗi không để lại trạng thái dở dang.

Render view hiện tại:

```tsx
const { rows, columns } = useDataGridView(grid);
```

`grid.rows` và `grid.columns` là getter sống. `useDataGridView` chỉ subscribe thay đổi view,
không subscribe selection/draft.

Gọi `updateView` trước khi React render danh sách hàng/cột mới (event handler, callback dữ
liệu, hoặc render từ `useDataGridView`). Render một view chưa được áp dụng là không hợp lệ
theo thiết kế vì lookup dùng stable ID.

Quy tắc:

- Active/selected được giữ khi ID còn tồn tại. Ô bị xoá được kẹp về hàng/cột gần nhất còn
  sống và kết quả báo `clamped`; view rỗng báo `cleared`.
- Range chỉ tồn tại khi cả hai endpoint còn; nếu không nó về `null` và bounds được tính lại.
- Editing hợp lệ giữ session và draft qua reorder/thay row; xoá hàng/cột đang edit sẽ cancel.
  Không auto-commit vì update view.
- Cell thay đổi giá trị nhận data version mới; cell không đổi không rerender. Subscription của
  cell bị xoá được giải phóng; cell mới subscribe được ngay.

Filter/sort vẫn là việc của app:

```ts
const visibleRows = rows.filter(matchesSearch).sort(compareRows);

grid.updateView({ rows: visibleRows });
```

Ẩn/đổi thứ tự cột chỉ là một danh sách cột mới:

```ts
grid.updateView({
  columns: allColumns.filter((column) => column.visible).map(toDataGridColumn),
});
```

## 9. Clipboard (copy / cut / paste)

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

### 9.1 Lệnh cho toolbar và context menu

Không cần giả lập keyboard event; các lệnh tương ứng có sẵn trên instance:

```ts
const copied = grid.copySelection(); // { status: "copied", text, rows, columns } | no-selection
if (copied.status === "copied") await navigator.clipboard.writeText(copied.text);

const cut = await grid.cutSelection(); // copy + xoá; vẫn trả text khi xoá thất bại
const pasted = await grid.pasteText(tsvText); // parse, validate, ghi một batch
const cleared = await grid.clearSelectedCells(); // một history operation
```

Mọi kết quả là discriminated union; thất bại có `status: "failed"` kèm lý do
(`no-target`, `validation-failed`, `commit-failed`, …), nên toolbar không được coi thao tác bị
từ chối là thành công. `copySelection()` đồng bộ; các lệnh còn lại resolve sau batch callback.
Adapter không bao giờ ghi vào system clipboard.

### 9.2 Cột có kiểu dữ liệu (clipboard codec)

```ts
const columns = [
  {
    id: "salary",
    getValue: (row) => row.salary,
    clipboardCodec: {
      serialize: (value) => String(value),
      parse: (text) => Number(text),
    },
  },
];
```

`serialize` chỉ ảnh hưởng text copy/cut; cache nội bộ vẫn giữ giá trị gốc. `parse` chạy trên text
paste trước validation/commit. Ô rỗng vẫn là clear (`null`) và không parse. Serializer throw →
copy/cut lỗi `codec-failed`; parser throw → toàn bộ paste lỗi, không ghi một phần. Định dạng vẫn
là TSV.

## 10. Undo / redo

```ts
const grid = createDataGrid({ /* ... */ history: { enabled: true, limit: 100 } });
```

`useDataGridKeyboard` đã map `Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z` và `Ctrl+Y`. Hiển thị state bằng:

```ts
const { canUndo, canRedo, undoDepth, redoDepth } = useDataGridHistory(grid);
```

Một edit, cut, paste hoặc clear thành công = một history entry. Các thao tác thất bại, bị
cancel và no-op không được ghi lại. Undo/redo đi qua `commitCellChanges` và **không validate
lại**; nếu giá trị đã thay đổi bên ngoài lưới, thao tác bị từ chối thay vì ghi đè.

```ts
const undone = await grid.undo();
if (undone.status === "conflict") {
  // undone.conflicts liệt kê các ô có giá trị hiện tại không còn khớp.
}
await grid.redo();
grid.clearHistory();
```

History chỉ nằm trong bộ nhớ. `useDataGridHistory` chỉ trả state; thực thi nằm trên `DataGrid`
để keyboard shortcut và toolbar dùng chung một đường.

## 11. Bàn phím tham khảo

| Phím                                | Hành động                                             |
| ----------------------------------- | ----------------------------------------------------- |
| Phím mũi tên                        | Di chuyển ô active (kẹp ở biên)                       |
| `Tab` / `Shift+Tab`                 | Commit, rồi di chuyển sang phải/trái (kẹp)            |
| `Enter` / `Shift+Enter`             | Bắt đầu chỉnh sửa, hoặc commit và di chuyển xuống/lên |
| `F2`                                | Bắt đầu chỉnh sửa                                     |
| Ký tự in được                       | Bắt đầu chỉnh sửa với ký tự đó làm draft              |
| `Escape`                            | Cancel edit                                           |
| `Shift` + phím mũi tên              | Mở rộng range                                         |
| `Home` / `End`                      | Cột đầu / cuối trong hàng hiện tại                    |
| `Ctrl/Cmd+Home` / `End`             | Ô đầu / cuối của lưới                                 |
| `PageUp` / `PageDown`               | Di chuyển theo `pageRowCount` hàng (mặc định 10)      |
| `Shift+Home` / `End`                | Mở rộng range tới biên hàng                           |
| `Ctrl/Cmd+Shift+Home` / `End`       | Mở rộng range tới biên lưới                           |
| `Ctrl/Cmd+Z` / `Shift+Z` / `Ctrl+Y` | Undo / redo                                           |

```ts
const onKeyDown = useDataGridKeyboard(grid, { pageRowCount: visibleRowCount });
```

Page size do adapter cung cấp; mặc định **10 hàng** nếu bỏ trống/không hợp lệ. `Ctrl` và `Meta`
được xử lý giống nhau; các phím có modifier khác vẫn thuộc browser.

Khi header đang focus: phím mũi tên di chuyển focus giữa các header cùng trục, `Enter`/`Space`
chọn, `Shift` + mũi tên đổi kích thước cột/hàng 8px. Resize handle vẫn focus được bằng pointer
và thao tác được bằng bàn phím nhưng không phải tab stop.

`Tab` cố ý ở lại bên trong lưới. Đó là một tradeoff về accessibility — hãy ghi lại nó, hoặc
cung cấp một control "thoát lưới" rõ ràng nếu người dùng của bạn cần.

## 12. Accessibility

Các hook phát ra các thuộc tính ARIA; bạn cung cấp tên và cấu trúc:

```tsx
const { gridProps } = useDataGridContainer(grid, { rowCount, columnCount }); // role="grid", tabIndex=-1
<tr {...getDataGridRowProps({ rowIndex })} />                                // role="row"
<th {...getDataGridColumnHeaderProps({ columnIndex })} />                    // role="columnheader"
<td {...cellProps} />                                                        // role="gridcell", aria-selected, tabIndex
```

- Focus là **DOM focus thật với roving tab index** — không phải `aria-activedescendant`.
- Khi chưa có ô active, container là tab stop duy nhất. Phím mũi tên, `Enter` hoặc `F2` sẽ vào
  và focus ô đầu tiên; `Tab` đi tiếp sang các header. Sau đó container là `tabIndex=-1` và ô
  active giữ tab stop.
- Chỉ header đầu tiên trên mỗi trục là tab stop; phím mũi tên di chuyển focus giữa các header.
  Resize handle không phải tab stop.
- Container vẫn là fallback lập trình khi ô đang focus bị unmount.
- Gán `aria-label` cho lưới; chỉ truyền `rowCount`/`columnCount` khi bạn biết chúng (chúng bao
  gồm hàng/cột header).
- Editor nhận `a11y.editorProps` (invalid/busy/describedby) và `a11y.errorProps` cho thông báo
  lỗi. Label và message vẫn là của bạn.
- Không phát ra `aria-disabled` / `aria-readonly`: chưa có capability model.
- Khi một ô đang focus bị unmount (virtualization), adapter khôi phục focus về một bản
  duplicate hoặc về grid container.

## 13. Thông báo screen reader (tuỳ chọn)

```tsx
const { regionProps, message } = useDataGridAnnouncements(grid, {
  politeness: "polite",
  clearDelayMs: 1000,
  rangeDelayMs: 150,
  format: (event) => (event.type === "active-cell" ? "Đã chọn ô" : undefined),
});

return <div {...regionProps} className="sr-only">{message}</div>;
```

Hook thông báo thay đổi active cell, range (debounce), bắt đầu/kết thúc edit, lỗi validation,
clipboard/clear và undo/redo. Message mặc định chỉ dùng ID/vị trí, không tự tạo label. Dùng
`format` hoặc `announce("...")` để tùy biến.

## 14. Frozen rows/columns (layout tuỳ chọn)

```tsx
const layout = useDataGridFrozenLayout(grid, { frozenRows: 1, frozenColumns: 2 });

<tr style={layout.getRowStyle(row.id)}>
  {grid.columns.map((column) => (
    <td key={String(column.id)} style={layout.getCellStyle({ rowId: row.id, columnId: column.id })}>
      {String(column.getValue(row))}
    </td>
  ))}
</tr>;
```

Helper trả CSS sticky cho row, cell, header row, frozen header cell và corner. Ứng dụng tự quản
lý scroll container, background, stacking context và virtualization. Không thay đổi Core.

## 15. Virtualization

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

## 16. Components API (tuỳ chọn)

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

## 17. API cheatsheet

### `DataGrid` (được trả về bởi `createDataGrid`)

| Nhóm       | Các member                                                                                                                          |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| State      | `getState()`, `subscribe()`, `subscribeCell()`                                                                                      |
| Capability | `getCapabilities()`, `isCellEditable()`                                                                                             |
| View       | `updateView()`, `getView()`, `subscribeView()`, getter `rows`/`columns`                                                             |
| Selection  | `selectCell()`, `getRange()`, `setRange()`, `extendRange()`, `replaceRange()`, `collapseRange()`, `clearRange()`, `isCellInRange()` |
| Editing    | `beginEdit()`, `updateDraft()`, `commitEdit()`, `cancelEdit()`                                                                      |
| Hàng/cột   | `selectRow()`, `selectRows()`, `selectColumn()`, `selectColumns()`, `selectAll()`                                                   |
| Header     | `getHeaderConfig()`, `getRowHeaderLabel()`, `getColumnHeaderLabel()`                                                                |
| Kích thước | `getColumnSize()`, `getRowSize()`, `setColumnWidth()`, `setRowHeight()`, resize sessions                                            |
| History    | `undo()`, `redo()`, `clearHistory()`                                                                                                |
| Clipboard  | `copySelection()`, `cutSelection()`, `pasteText()`, `clearSelectedCells()`                                                          |
| Vòng đời   | `dispose()`                                                                                                                         |

### Hooks

| Hook                            | Trả về                                                       |
| ------------------------------- | ------------------------------------------------------------ |
| `useDataGridView`               | `{ rows, columns, version }` của view hiện tại               |
| `useDataGridState`              | `{ activeCell, selectedCell, range, editing, version }`      |
| `useDataGridSelection`          | `{ activeCell, selectedCell, range }`                        |
| `useDataGridEditing`            | phiên chỉnh sửa hoặc `null`                                  |
| `useDataGridCell`               | `{ active, selected, editing, editable, cellProps }`         |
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

## 18. Lỗi thường gặp

| Triệu chứng                    | Nguyên nhân                                                           |
| ------------------------------ | --------------------------------------------------------------------- |
| Selection mất sau khi filter   | Hàng bị key lại theo index — dùng `getRowId` ổn định                  |
| Lưới rerender mỗi lần gõ phím  | Dùng `useDataGridState` quá rộng trong các ô — dùng `useDataGridCell` |
| Editor đóng nhưng không lưu gì | Thiếu callback `commitEdit`, hoặc nó không ghi vào hàng               |
| `Escape` đóng cả dialog        | Editor không gọi `stopPropagation()`                                  |
| Tab nhảy ra khỏi layout lưới   | Editor gọi `preventDefault()` trên Tab — hãy để Tab đi qua            |
| Paste không làm gì             | Thiếu `commitCellChanges` (paste không thể tự ghi thay bạn)           |
| Hai lưới tranh nhau focus      | Một instance được render ở hai nơi — hãy tạo một cái cho mỗi màn hình |

## 19. Không bao gồm (theo thiết kế)

Fill handle, clipboard rich/HTML/Excel, sorting/filtering (dữ liệu vẫn là của bạn), formula
engine, virtualizer tích hợp, styled component, capability model read-only/disabled, history
cộng tác hoặc lưu bền, adapter Vue/Svelte (dự kiến).

## 20. Phát triển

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
