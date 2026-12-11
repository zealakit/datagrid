# Hooks & Functions

[English](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/hooks-and-functions.md) · **Tiếng Việt** · [中文](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/hooks-and-functions.md)

[Giới thiệu](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.vi-VN.md) · [Prebuilt Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/prebuilt-components.md) · [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/base-components.md) · **Hooks & Functions** · [Ví dụ](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/examples.md) · [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/api-reference.md)

Trang này giải thích lớp Hooks & Functions của Zealakit Data Grid (Zealagrid).

## Lớp này cung cấp gì

Hooks expose state và subscription reactive của grid. Functions tạo instance, tạo ARIA props dùng
lại và hỗ trợ thao tác imperative. Cả hai dùng độc lập với Prebuilt Components.

```tsx
import { createDataGrid, useDataGridState } from "@zealakit/datagrid-react";

const grid = createDataGrid({
  rows,
  columns,
  getRowId: (row) => row.id,
});

function Status() {
  const state = useDataGridState(grid);
  return <span>{state.activeCell ? String(state.activeCell.columnId) : "none"}</span>;
}
```

Tạo một instance ngoài React render. Instance có thể được dùng bởi hooks, Base Components và Prebuilt
Components.

## Tham chiếu hooks

### State, view và cell

| Hook                   | Trả về                                                | Dùng cho                    |
| ---------------------- | ----------------------------------------------------- | --------------------------- |
| `useDataGridState`     | Active/selected cell, range, editing session, version | Status bar và state UI rộng |
| `useDataGridSelection` | Active cell, selected cell, range                     | UI selection tuỳ chỉnh      |
| `useDataGridEditing`   | Editing session hoặc `null`                           | UI editing tuỳ chỉnh        |
| `useDataGridRange`     | Range đã resolve hoặc `null`                          | UI nhận biết range          |
| `useDataGridView`      | Rows, columns, ID và version hiện tại                 | Render view hiện tại        |
| `useDataGridCell`      | State active/selected/editing/editable và `cellProps` | Markup cell tuỳ chỉnh       |

`useDataGridCell` là subscription granular cho cell; không subscribe cell không liên quan.

### Tương tác

| Hook                           | Trả về                                                       | Dùng cho                            |
| ------------------------------ | ------------------------------------------------------------ | ----------------------------------- |
| `useDataGridKeyboard`          | Handler `onKeyDown`                                          | Kết nối keyboard navigation/editing |
| `useDataGridRangeSelection`    | `selectionProps` (`onPointerDown`/`onDoubleClick`)           | Pointer selection và drag range     |
| `useDataGridClipboard`         | `clipboardProps` (`onCopy`/`onCut`/`onPaste`)                | Tích hợp clipboard trình duyệt      |
| `useDataGridHistory`           | `{ enabled, limit, canUndo, canRedo, undoDepth, redoDepth }` | Nút undo/redo                       |
| `useDataGridContextMenu`       | Menu state, action, execute, close, native props             | Context menu do ứng dụng render     |
| `useDataGridEditInteraction`   | `{ onDoubleClick }` và dismiss policy                        | Composition edit cho Custom Grid    |
| `useDataGridEditorFocusTarget` | Không trả về; đăng ký focus target                           | Editor/portal focus                 |
| `useDataGridEditorKeyboard`    | Handler `onKeyDown` IME-safe                                 | Editor keyboard dùng chung          |

### Sizing và resizing

| Hook                       | Trả về                           | Dùng cho                       |
| -------------------------- | -------------------------------- | ------------------------------ |
| `useDataGridSizing`        | Sizing snapshot                  | Trạng thái hoặc control sizing |
| `useDataGridResizeSession` | Resize session hoặc `null`       | UI resize tuỳ chỉnh            |
| `useDataGridColumnSize`    | Width/min/max/resizing của cột   | Layout cột                     |
| `useDataGridRowSize`       | Height/min/max/resizing của hàng | Layout hàng                    |
| `useDataGridColumnResize`  | Handle props và command cho cột  | Handle cột tuỳ chỉnh           |
| `useDataGridRowResize`     | Handle props và command cho hàng | Handle hàng tuỳ chỉnh          |

### Header, accessibility và layout

| Hook                       | Trả về                                     | Dùng cho                |
| -------------------------- | ------------------------------------------ | ----------------------- |
| `useDataGridContainer`     | Container ARIA và focus registration props | Root container          |
| `useDataGridHeaderConfig`  | Header configuration                       | Layout header tuỳ chỉnh |
| `useDataGridColumnHeader`  | Column header props, label, selection      | Column headers          |
| `useDataGridRowHeader`     | Row header props, label, selection         | Row headers             |
| `useDataGridCornerHeader`  | Corner header props                        | Góc select-all          |
| `useDataGridAnnouncements` | Thông báo qua vùng chung của trang               | Thông báo screen reader |
| `useDataGridFrozenLayout`  | Sticky style + region/offset/z-index       | Frozen rows/columns     |

Không có model `aria-activedescendant`. Base Components và hooks dùng DOM focus thật với
`tabIndex` roving.

## Tham chiếu functions

| Function                       | Mô tả                                | Dùng cho                 |
| ------------------------------ | ------------------------------------ | ------------------------ |
| `createDataGrid`               | Tạo grid instance do adapter sở hữu. | Khởi tạo mọi cấp API.    |
| `getDataGridRowProps`          | Trả về row ARIA props có thể ghép.   | Markup row tuỳ chỉnh.    |
| `getDataGridColumnHeaderProps` | Trả về column-header ARIA props.     | Markup header tuỳ chỉnh. |
| `getDataGridColumnLabel`       | Trả về label cột một-based.          | Label đơn giản tự sinh.  |

`createDataGrid` nhận `rows`, `columns`, `getRowId`. Option khác gồm editing callback, validation,
batch write, history, sizing, headers, capabilities, keyboard page size, virtualization focus và
activation mode. Xem [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/api-reference.md).

## Ví dụ: hooks với Base Components

```tsx
import {
  createDataGrid,
  Grid,
  GridBody,
  GridCell,
  GridRow,
  useDataGridSelection,
} from "@zealakit/datagrid-react";
import type { DataGrid } from "@zealakit/datagrid-react";

type Person = { id: number; name: string };

const grid = createDataGrid<Person, number, string>({
  rows: [
    { id: 1, name: "Ada" },
    { id: 2, name: "Grace" },
  ],
  columns: [{ id: "name", getValue: (row) => row.name }],
  getRowId: (row) => row.id,
});

function SelectionStatus({ grid }: { grid: DataGrid<Person, number, string> }) {
  const { activeCell, selectedCell } = useDataGridSelection(grid);
  return (
    <p>
      Active: {activeCell ? `${activeCell.rowId}/${activeCell.columnId}` : "none"} · Selected:{" "}
      {selectedCell ? `${selectedCell.rowId}/${selectedCell.columnId}` : "none"}
    </p>
  );
}

export function App() {
  return (
    <>
      <SelectionStatus grid={grid} />
      <Grid instance={grid} aria-label="People">
        <GridBody>
          {grid.rows.map((row) => (
            <GridRow key={row.id} rowId={row.id}>
              <GridCell columnId="name">{row.name}</GridCell>
            </GridRow>
          ))}
        </GridBody>
      </Grid>
    </>
  );
}
```

## Ví dụ: hành vi tuỳ chỉnh với functions

```tsx
import { useDataGridHistory } from "@zealakit/datagrid-react";
import type { DataGrid } from "@zealakit/datagrid-react";

type Person = { id: number; name: string };

function Toolbar({ grid }: { grid: DataGrid<Person, number, string> }) {
  const history = useDataGridHistory(grid);

  const copy = async () => {
    const result = grid.copySelection();
    if (result.status === "copied") {
      await navigator.clipboard.writeText(result.text);
    }
  };

  return (
    <>
      <button type="button" onClick={() => void grid.undo()} disabled={!history.canUndo}>
        Undo
      </button>
      <button type="button" onClick={() => void grid.redo()} disabled={!history.canRedo}>
        Redo
      </button>
      <button type="button" onClick={() => void copy()}>
        Copy
      </button>
    </>
  );
}
```

`copySelection` là synchronous. `cutSelection` và `pasteText` resolve sau khi batch callback của ứng
dụng hoàn tất.

## Ghi chú feature

### Editing

`createDataGrid` nhận `validateEdit` và `commitEdit`. `validateEdit` có thể trả promise;
`commitEdit` có thể async. Kết quả được guard bằng session ID và draft revision. Commit/cancel tường
minh; grid không commit khi blur, unmount hoặc scroll. Editor tuỳ chỉnh nhận contract được ghi tại
[API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/api-reference.md).

### Capability và read-only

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
  isCellEditable: ({ columnId }) => columnId !== "id",
});
```

Capability cố định cho instance. Cell read-only phát `aria-readonly`; không có capability model
disabled.

### Clipboard

Dùng `useDataGridClipboard` cho copy/cut/paste event, hoặc gọi `grid.copySelection()`,
`grid.cutSelection()`, `grid.pasteText(text)`, `grid.clearSelectedCells()` từ toolbar. Format ngoài là
TSV. Paste dùng `validateCellChange` và `commitCellChanges`; grid không mutate rows. Cột có thể cung
cấp `clipboardCodec` để serialize/parse theo kiểu.

### History

Cấu hình `history: { enabled: true, limit?: number }`. `useDataGridHistory` expose trạng thái;
`grid.undo()` / `grid.redo()` ghi qua `commitCellChanges`. History chỉ lưu previous/new value của các
cell bị ảnh hưởng, không lưu full-grid snapshot.

### Sizing và auto-fit

Cấu hình qua `sizing`; điều khiển bằng `setColumnWidth`, `setRowHeight`, reset method và resize hook.
Auto-fit do người dùng kích hoạt; grid virtualized có thể cung cấp
`sizing.autoFit.measureColumn`/`measureRow` để đo nội dung ngoài window. Không có resize history.

### Context menu

`useDataGridContextMenu` trả về state, action built-in/custom, execute, close và native context-menu
props (`onContextMenu` và `onKeyDown`). Keyboard prop mở menu cho cell đang focus bằng Shift+F10 hoặc
phím ContextMenu. DOM, CSS, positioning, icon, keyboard roving, Escape và outside-click do ứng dụng
sở hữu khi dùng hook trực tiếp; Prebuilt `contextMenu` đã composition các phần đó. Action clipboard
built-in cần `navigator.clipboard`; lỗi permission trả về failed result.

### Editing interaction

`useDataGridEditInteraction(grid, behavior)` trả về `{ onDoubleClick }` và cài dismiss listener. Gắn
handler vào grid root. Policy không commit khi scroll/unmount, và `cellClick: "commit"` không đổi
selection nếu validation reject.

### Editor utilities

`useDataGridEditorFocusTarget(ref, registerFocusTarget)` đăng ký element đang mount và clear khi
unmount. `useDataGridEditorKeyboard({ commit, cancel, onKeyDown? })` trả về handler IME-safe: Tab cho
grid navigation, Enter commit, Escape cancel; custom `onKeyDown` có thể opt out bằng `preventDefault`.
Không tự commit on blur/unmount.

### Announcements và frozen layout

`useDataGridAnnouncements` đọc hoạt động của bảng cho screen reader qua live region dùng chung của cả trang
(`@zealakit/ui-engine`). Bạn không cần render gì; hook trả về `announce` cho thông báo riêng của ứng dụng, label
và message vẫn do ứng dụng sở hữu.

`useDataGridFrozenLayout(grid, { frozenRows, frozenColumns: idOrIndex[], … })` — pin header và cột quan trọng trong markup tuỳ chỉnh
trả về sticky style helper và metadata: `getCellLayout`, `getHeaderCellLayout`,
`getRowHeaderLayout`, `getRowLayout`. Layout gồm region, offset `top`/`left`, z-index và style. Hỗ trợ
nhiều cột leading, resize, reorder, cột bị ẩn và giao header/row-header. Ứng dụng sở hữu scroll
container, background, border, shadow và visual state.

### Capability lúc chạy, trạng thái ô và module

- `grid.setCapabilities(next)` và `grid.setCellEditabilityResolver(fn | null)` đổi hành vi mà không
  tạo lại instance; selection, history và sizing được giữ nguyên. `DataGrid` dựng sẵn áp dụng
  `features` theo cách này.
- `useDataGridCell` trả thêm `isSelectedCell`, `inRange`, `isRangeAnchor`, `rangeEdges`; `cellProps`
  thêm `data-range-edge="top right"` / `data-range-anchor` để tạo kiểu vùng chọn chỉ bằng CSS.
- `createDataGrid({ modules })` ghép các module tính năng; đọc bằng `grid.getModule(name)` hoặc
  `useDataGridModule(grid, name)`.
- `useDataGridKeyboard(grid, { bindings })` gán lại hoặc tắt phím. Mặc định bật: Delete/Backspace,
  Ctrl/Cmd+mũi tên, Shift+Space, Ctrl/Cmd+Space, Ctrl/Cmd+A.
- `isDataGridSuccess`, `isDataGridNoop`, `isDataGridError` phân loại kết quả lệnh và lỗi `DG####`.
  Ở chế độ development adapter cảnh báo (một lần) khi `getRowId` không ổn định, mảng `columns` đổi
  danh tính mỗi lần render, thiếu `commitCellChanges` cho history/paste, hoặc focus ô chưa mount mà
  không có `scrollToCell`.

### Sắp xếp, lọc, tìm kiếm, cây và phân trang

Cài module một lần: `createDataGrid({ modules: [sorting(), filtering(), search(), tree({ getParentId }), pagination()] })`.
Hook: `useDataGridSorting`, `useDataGridFilters`, `useDataGridColumnFilter`, `useDataGridSearch`,
`useDataGridTree`, `useDataGridPagination`; prop getter `getDataGridSortHeaderProps`
(`aria-sort`), `getDataGridFilterInputProps`, `getDataGridTreeRowProps` (`aria-level`,
`aria-expanded`...). Với `DataGrid` dựng sẵn dùng `features={{ sorting, filtering, tree, pagination }}`.
Dữ liệu `rows` không bao giờ bị thay đổi; hàng đang sửa được giữ nguyên vị trí cho đến khi kết thúc.

### Nhóm hàng và tổng hợp

`createDataGrid({ modules: [grouping({ initial: ['region'], footer: true })] })` (không dùng cùng
`tree`). Cột bật `aggregate` (`"sum"`, `"avg"`, `"min"`, `"max"`, `"count"`, `"countDistinct"` hoặc
hàm). Hàng tiêu đề nhóm và hàng tổng là hàng tổng hợp: không sửa được, dán/cắt bỏ qua chúng, và
callback của bạn chỉ nhận hàng dữ liệu. Hook: `useDataGridGrouping`, `getDataGridGroupRowProps`,
`useDataGridAggregate`; `DataGrid` dựng sẵn dùng `features.grouping`.

### Virtualization

Thư viện không có virtualizer tích hợp. Render một window rows/cells và dùng
`virtualization.scrollToCell` cùng `focusTimeoutMs` cho focus target chưa mount. Cell registration
dùng identity ổn định `{ rowId, columnId }`, nên remount cell/editor sẽ khôi phục session và focus.

## Khi nào dùng lớp này

Dùng Hooks & Functions khi:

- markup grid hoàn toàn do ứng dụng sở hữu;
- đang xây toolbar, status bar, context menu hoặc custom editor;
- cần tích hợp với virtual window hoặc data source của ứng dụng;
- muốn chia sẻ instance với Prebuilt hoặc Base UI.

Dùng [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/base-components.md) cho cấu trúc, và
[Prebuilt Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/prebuilt-components.md) cho UI mặc định hoàn chỉnh.
